# Tasks — make-link-save-durable

Legend: `[x]` done + verified · `[~]` code landed, runtime verification blocked on infra · `[ ]` not started

## 0. Infra prerequisites (deploy dependency — confirm before apply)
- [~] 0.1 Provision a Redis service on the Coolify/Railway deploy; set `REDIS_*` env. **Local:** `brew` Redis 8 running on `127.0.0.1:6379`, `predis` client installed, `.env` flipped — verified enqueue→pop below. **Prod:** still needs the Coolify Redis host/password (your credentials).
- [ ] 0.2 Add a long-running `php artisan queue:work --queue=enrichment` worker process to the deploy (Procfile/Coolify service). Confirm it restarts on deploy. (Local: verified the worker pops the `enrichment` queue.)
- [x] 0.3 **Decided: Laravel Reverb** — first-party, self-hosted, no SaaS credentials, pusher-protocol client. Documented in `design.md`.

## 1. Durable async core (`durable-link-save`)
- [x] 1.1 Set `QUEUE_CONNECTION=redis`. Local `.env` now `redis` (was `sync`, the root bug). **Verified:** `EnrichCardJob` dispatched to `enrichment` sits in Redis (`llen=1`) and only runs when a `queue:work` worker pops it (`DONE`, `llen=0`) — no longer inline in the request. Prod flip lands the same once the Coolify Redis (0.1) exists.
- [x] 1.2 Moved `ScraperService::scrape()` out of `SaveCardAction` into the enrichment path; `store` performs no network I/O. (Test: *defers completeness to enrichment — the save never scrapes in-request*.)
- [x] 1.3 `SaveCardAction` persists the card as `processing` + enqueues, returns immediately.
- [x] 1.4 **Verify:** test asserts `ScraperService::scrape` is never called during save and `EnrichCardJob` is pushed.

## 2. Idempotency (`durable-link-save`)
- [x] 2.1 Added `app/Support/UrlNormalizer.php` (lowercase host, strip `www`, strip tracking params, strip trailing slash + fragment, sort query). Unit-tested for canonical-key stability.
- [x] 2.2 Migration `2026_06_05_000000_add_idempotency_key_to_cards` adds `idempotency_key` + unique `(user_id, idempotency_key)`. Mirrored into the test schema (`RefreshTestDatabase`).
- [x] 2.3 `store` returns the existing card on key match; race-safe via `QueryException` catch → return the unique-index winner.
- [x] 2.4 **Verify:** same URL (and tracking-param variant) → one card; distinct URLs → two; idempotency scoped per user.

## 3. No zombie states (`durable-link-save`)
- [x] 3.1 `EnrichmentService::process` already guards re-scrape via `preview_source`, so re-running on a complete card is safe (idempotent).
- [x] 3.2 `EnrichCardJob` already declares `$tries=3`, `$backoff=[10,30,60]`, `$timeout`, and a `failed()` that settles status to its true completeness (never leaves `processing`).
- [x] 3.3 `cards:autocomplete` reconciler retained as the last-resort safety net (`routes/console.php`).
- [x] 3.4 **Verify:** forced-permanent-failure test asserts the card settles `incomplete` via the `failed()` path (clears `processing`, records `enrichment_error`).

## 4. Real-time graduation (`realtime-card-graduation`)
- [x] 4.2 Added `App\Events\CardGraduated` (`ShouldBroadcast`, private `user.{id}` channel) and a `Card::booted()` hook that dispatches it on any `processing → complete|incomplete` transition — one source of truth across job/`failed()`/reconciler. (Tests: broadcasts on graduation; silent on non-graduating updates.)
- [x] 4.1 Reverb installed (`install:broadcasting --reverb`): `config/broadcasting.php` default `reverb`, `bootstrap/app.php` wires `channels: routes/channels.php`, and `/broadcasting/auth` is registered. `routes/channels.php` authorizes the private `user.{id}` channel with a **string** UUID compare (fixed the scaffold's `(int)` cast). **Tested:** `CardChannelAuthTest` (3) asserts own→allow, other→deny, and guards the int-cast trap. Local `REVERB_*` dev keys set; prod keys are your credentials.
- [x] 4.3 Client wired: `@laravel/echo-react` + `laravel-echo` + `pusher-js` installed; `app.tsx` `configureEcho` reads `VITE_REVERB_*`; `Feed/Index.tsx` subscribes via `useEcho('user.{id}', '.card.graduated')` → `applyGraduation` swaps group → wall + toasts. The 3s poll is demoted to a fallback (5s head start, routes through the same `graduatedRef`-guarded handler so realtime and poll never double-apply). Typechecks clean; `vite build` green; suite 91 passed / 0 failed.
- [ ] 4.4 **Verify (needs running stack):** `reverb:start` + worker + browser → socket connected graduates with no poll; socket blocked → poll fallback still graduates. Runtime-only; code paths above are unit-safe.

## 5. Offline resilience (`offline-save-resilience`)
- [x] 5.1 `public/manifest.webmanifest` (+ `public/icon.svg`) linked from `app.blade.php`; `public/sw.js` registered at root scope via `resources/js/lib/offline-save.ts` (imported in `app.tsx`).
- [x] 5.2 Hand-rolled SW: `fetch` intercepts `POST /api/cards`, on network failure stashes the request in IndexedDB + returns `202 {queued:true}` and registers a `sync`. Replay re-POSTs with the **stored headers + body** (carries CSRF + the URL the server derives the idempotency key from), so double-replay converges to one card.
- [x] 5.3 iOS/Safari fallback (no SyncManager): `offline-save.ts` posts `{type:'flush-saves'}` to the SW on `online` and on `visibilitychange→visible`; the SW drains the same queue.
- [x] 5.4 `AddCardModal` shows a calm "Saved offline — we'll sync it when you're back online" state (CloudOff, muted) on a `202`/offline save — distinct from the red validation error. No error banner (matches the project's no-error-banner rule).
- [ ] 5.5 **Verify (Chrome DevTools — needs a logged-in browser + throwaway DB):** offline → save → queued; close tab; online → SW replays → exactly one card; double replay → still one. Runtime-only; gated on auth credentials + not polluting the shared corpus. Replay-idempotency is unit-proven server-side (`DurableLinkSaveTest` dedup) — the SW just re-POSTs through that guard.

## 6. Cross-reference & docs
- [x] 6.1 `design.md` documents how client consumption folds into `frontend-stack-overhaul`'s `effect-server-sync` / `xstate-ui-controllers` (interim Echo subscription absorbed once the XState machine lands).
- [x] 6.2 README "Durable Save Flow" subsection describes the acknowledge-first, idempotent, no-zombie save; flags the offline/real-time pieces as designed extensions.
