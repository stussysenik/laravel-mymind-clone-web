# Design — make-link-save-durable

## The invariant we are buying

> Once the server returns `201` for a save, the card **will** reach a terminal status (`complete` or `incomplete`) exactly once, regardless of whether the client ever returns.

This decomposes into three independent guarantees, each owned by one capability:

| Guarantee | Mechanism | Capability |
|-----------|-----------|------------|
| Slow work is not tied to the request | Durable Redis queue + worker; scrape moved into the job | `durable-link-save` |
| Retries converge to one card | Deterministic idempotency key + unique index | `durable-link-save` |
| A save survives the client dying before `201` | Service-worker Background Sync replay | `offline-save-resilience` |
| The feed learns of completion without polling | Broadcast on graduation | `realtime-card-graduation` |

## Decision 1 — Durable async, not `sync`

**Problem.** `QUEUE_CONNECTION=sync` makes `dispatch()` run inline; combined with a synchronous `ScraperService::scrape()` in `SaveCardAction`, the whole pipeline executes inside the POST. The request is the unit of durability, and requests are abortable.

**Decision.** `QUEUE_CONNECTION=redis` with a running `queue:work --queue=enrichment` worker. `CardApiController::store` persists the card as `processing` and enqueues `EnrichCardJob`, then returns `201` immediately. `ScraperService::scrape()` moves **into** `EnrichCardJob` so no network I/O happens in the request.

**Trade-off.** Requires Redis + a worker process on the deploy (Coolify/Railway). This is real infra, but it is the only way "async" can mean async. Without it, every other guarantee here is theatre.

**Why Redis over the database queue:** the user selected Redis. It also doubles as the broadcast transport (Decision 4) and handles delayed/backoff retries efficiently, avoiding a second moving part.

## Decision 2 — Idempotency = determinism

**Problem.** "At-least-once" delivery (durable queues, retries, offline replay) means the same save can arrive multiple times. Without dedup that produces duplicate cards — the opposite of deterministic.

**Decision.** Derive an **idempotency key** `sha256(user_id + ':' + normalize(url))` where `normalize` lowercases the host, strips tracking params and trailing slashes, and resolves to a canonical form. Persist it on the card with a **unique index** `(user_id, idempotency_key)`. `store` performs an upsert keyed on it: a repeat save returns the existing card (and its current status) rather than creating a new row.

**Why this is "mathematically deterministic":** the save becomes a pure function of `(user, url)`. At-least-once delivery + an idempotent sink = **effectively-once** outcome. Replays, double-taps, and reconciler retries are all safe by construction, not by timing.

**Trade-off.** URL normalization has edge cases (URLs that are semantically distinct but normalize equal, e.g. SPA fragment routes). The normalizer is conservative — when in doubt, keep more of the URL so distinct artifacts stay distinct. Documented and unit-tested against fixtures.

## Decision 3 — No terminal-less states

**Problem.** A job that dies mid-flight leaves the card in `processing` forever (today rescued only by the 5-min reconciler).

**Decision.** Every enrichment job is **idempotent** (re-running on an already-complete card is a safe no-op / overwrite) and declares bounded `$tries` + exponential `backoff()`. A `failed()` handler settles the card to its true completeness (`incomplete`) and records the error in metadata — never leaves `processing`. The `cards:autocomplete` sweep is **retained** as a defense-in-depth reconciler that catches the rare case where even the queue's retry budget is exhausted, but it is no longer load-bearing for the happy path.

## Decision 4 — Event-driven completion, poll as fallback

**Problem.** The feed discovers completion by polling (`card-saved` + poll-until-complete in `Feed/Index.tsx`), which is laggy and wasteful.

**Decision.** On graduation, dispatch a `CardGraduated` broadcast event on a per-user private channel. The feed subscribes and migrates the card group → wall on receipt. **Polling is kept only as a degraded fallback** when the socket is unavailable, so the feature degrades gracefully rather than breaking.

**Transport (task 0.3) — Laravel Reverb.** Decided over the alternatives:

| Option | Verdict |
|--------|---------|
| **Laravel Reverb** ✅ | First-party, self-hosted (one extra Coolify process), speaks the pusher protocol so the client is stock `laravel-echo` + `pusher-js`. **No SaaS credentials.** Can scale horizontally via Redis pub/sub later. |
| Redis pub/sub + Echo | Still needs a separate socket server (soketi / laravel-echo-server) — more moving parts than Reverb for no gain here. |
| Pusher / Ably | Managed, zero-ops, but **paid external credentials** and data leaves the box. Rejected. |

Redis stays the queue backend (Decision 1) and is Reverb's future scaling layer; the realtime hop itself is Reverb.

**As built.** `CardGraduated` (`ShouldBroadcast`, private `user.{id}`, `broadcastAs('card.graduated')`, payload `{id, status}`). Client: `app.tsx` `configureEcho({ broadcaster:'reverb', ...VITE_REVERB_* })`; `Feed/Index.tsx` `useEcho('user.{id}', '.card.graduated')` → re-fetch + group→wall + toast, deduped against the poll via a `graduatedRef` set so the two paths never double-apply. Channel auth is a **string** UUID compare in `routes/channels.php` (the scaffold's `(int)` cast collapsed every UUID to `0`).

**Relationship to `frontend-stack-overhaul`.** The *client* consumption — modelling `idle → saving → queued → processing → complete | incomplete` as a deterministic chart, and typed retry on the fetch — is exactly what the pending `xstate-ui-controllers` and `effect-server-sync` capabilities exist to do. This change defines the **server event contract and channel**, not the client state machine, to avoid duplicating those capabilities. If `frontend-stack-overhaul` lands first, the feed subscribes from within an XState machine; if this lands first, a thin Echo subscription is the interim consumer and is later absorbed.

## Decision 5 — Background Sync for the kill-before-ack case

**Problem.** Durable server queues only help **after** the server accepts the request. A save that never reaches the server (offline, app killed mid-POST) is lost.

**Decision.** Register a service worker with a Background Sync queue for the `POST /api/cards` route. When the network is unavailable, the request is queued in the SW and replayed when the browser fires `sync` on reconnect — surviving a cold app restart. The replay carries the idempotency key (Decision 2), so it cannot double-save. The UI shows a distinct "queued — will save when back online" state rather than a hard failure.

**As built (hand-rolled, not Workbox).** `public/sw.js` keeps a single `pending-saves` IndexedDB store — no asset caching, minimal blast radius. Its `fetch` handler intercepts only `POST /api/cards`: tries the network, and on failure stashes `{url, method, headers, body}` and returns `202 {queued:true}`. Replay re-POSTs with the **stored headers** (so the session CSRF token rides along) and body; the server derives the idempotency key from the URL, so a partial replay (card created, queue-delete missed) still converges to one card. **iOS has no SyncManager**, so `resources/js/lib/offline-save.ts` also pokes the SW with a `flush-saves` message on `online` and `visibilitychange→visible`; the SW drains the same queue either way. On successful replay the SW `postMessage`s the card back to the page, which re-emits the existing `card-saved` event — the feed inserts it with no special-casing. `AddCardModal` renders the queued state as a calm CloudOff line, never a red banner.

**Trade-off / commitment.** This commits the app to being a PWA (a registered service worker, a manifest). Background Sync is well-supported in Chromium; Safari/iOS lacks the Background Sync API, so iOS degrades to "replay on next foreground/online" via a `visibilitychange` + `online` flush of the same SW queue. Documented per-platform.

## Sequencing

1. **Durability core (`durable-link-save`):** Redis queue + worker, move scrape into the job, idempotency key + unique index, retry/`failed` settling. This alone removes the zombie-card class of bugs and is independently shippable.
2. **Broadcast (`realtime-card-graduation`):** `CardGraduated` event + channel; feed subscribes, poll demoted to fallback.
3. **Offline (`offline-save-resilience`):** service worker + Background Sync replay; queued-state UI. Depends on Decision 2's idempotency being in place.
