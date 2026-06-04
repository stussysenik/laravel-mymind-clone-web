## Why

"Queued" is a black box. A live Chrome DevTools trace of the save → enrichment → feed path on **2026-06-04** (logged in as a real user, real saves of `youtube.com/...` and `tailwindcss.com`) confirmed that the *extractor itself is reliable* — both the YouTube special-case and the generic OG scraper graduate `processing → complete` with real media, titles, and tags in ~2–3s of worker time. The problem is everything **around** the extractor: getting that progress to the user is neither expressive, deterministic, nor currently working.

The trace surfaced five concrete defects:

1. **The websocket transport never connects.** The Echo client's upgrade to Reverb fails with **HTTP 413** (`ws://localhost:8080/app/... → Unexpected response code: 413`) because the request's cookie header exceeds Reverb's `max_request_size` (default `10_000` bytes, `config/reverb.php`). On a real session the cookie jar is large enough that the socket can *never* open. This is the websocket twin of the recent nginx `client_header_buffer` fix — except a websocket handshake cannot be retried into success the way an HTTP request can.

2. **The completion event is itself a queued job that never ships.** `CardGraduated implements ShouldBroadcast` (not `ShouldBroadcastNow`), so each graduation is enqueued on the `default` queue. With no worker draining `default`, broadcasts pile up (`default = 3` observed) and never reach the transport — so even a connected socket would receive nothing.

3. **Progress is collapsed to one opaque label.** The pipeline already computes four real stages — `scraping → analyzing → embedding → complete` (`app/Services/EnrichmentService.php`) and writes them to `metadata.enrichment_stage` — but the only event ever emitted is the *final* `CardGraduated`. The intermediate stages are invisible. The user sees "processing" and then, eventually, a finished card, with nothing deterministic in between.

4. **The poll fallback gives up before slow work finishes.** The feed polls 10× every 3s after a 5s delay (~35s ceiling) and then stops forever. In the trace it exhausted ~3s *before* enrichment completed, leaving the card visibly stuck in `processing` with no recovery short of a reload.

5. **The save path is fragile in ways that read as "broken extraction."** Saving 500'd outright until a pending migration (`add_idempotency_key_to_cards`) was applied, and nothing auto-drains the `enrichment` queue (the `pnpm dev` worker had no `--queue=enrichment`), so cards sat in `processing` indefinitely. These are not extraction failures — they are delivery/durability failures wearing an extraction costume.

The product bar is "the user always knows, precisely and continuously, what is happening to their save." That calls for a **server-push stream of deterministic stage events** plus an **optimistic UI** that owns the in-flight card from the instant **Save** is pressed and reconciles it idempotently as real progress arrives — not a websocket whose handshake the browser's own cookies defeat.

## What Changes

This change **replaces the websocket realtime transport** (`make-link-save-durable` → `realtime-card-graduation`: Reverb + Echo + queued `CardGraduated` broadcast) with **Server-Sent Events**, and upgrades the payload from a single terminal "graduated" signal to a **continuous, ordered stage stream**.

### New — `enrichment-progress-stream`
A per-user **SSE endpoint** that streams enrichment lifecycle events over a plain authenticated HTTP `GET` (`text/event-stream`).

- The enrichment pipeline **emits a progress event at every stage transition** (`queued → scraping → analyzing → embedding → complete | incomplete | failed`), not only at graduation, so the client receives frequent, ordered, deterministic updates.
- Events are **scoped to the owning user** by the normal session guard (no per-channel signature dance), carry `{ cardId, stage, status, updatedAt }`, and are **resumable** via `Last-Event-ID` so a dropped connection replays missed transitions instead of losing them.
- Because it is ordinary HTTP, it is **not subject to Reverb's `max_request_size`** and survives large cookie headers; there is **no separate websocket process** to keep alive.

### New — `optimistic-save-ui`
The client owns the in-flight card deterministically.

- On **Save**, the card appears **immediately and optimistically** at the top of the feed in a `queued` state, before the `201` returns.
- The card's visible state is driven by the **stage stream**, advancing through named stages; reconciliation between the optimistic add, the SSE stream, and the (now deep-fallback) poll **converges to exactly one card** via the existing idempotency key.
- In-flight, error, and retry states are **explicit and named** — never a bare "processing" with no further information, and never an error banner (per the project's no-error-banner rule); a failed enrichment settles to a calm terminal state with a retry affordance.

### Modify — `enrichment-progress-visibility`
The existing capability already names the stage in the detail modal and shimmers previews from `metadata.enrichmentStage`. This change makes that display **live**: the stage label advances in real time **as stream events arrive**, rather than only reflecting whatever metadata happened to be loaded.

### New — `feed-pagination-affordance`
Make "load more" a first-class, consistently-styled affordance.

- The load-more control is **restyled to the app's Tailwind/CSS-variable vocabulary** (the current `pa3 br-pill b--black-10 bg-black-5` Tachyons classes are undefined in `uno.config.ts` and render the button square, borderless, and hover-less when it appears).
- Pagination is **discoverable and consistent** — the affordance reads as an intentional, CTA-adjacent element, with a clear "N remaining" / end-of-feed state.

## Impact

- **Affected specs:** `enrichment-progress-stream` (new), `optimistic-save-ui` (new), `enrichment-progress-visibility` (modified — live stream-driven), `feed-pagination-affordance` (new).
- **Supersedes:** the **transport** of `make-link-save-durable` → `realtime-card-graduation` (Reverb/Echo/`CardGraduated` broadcast). That capability's *intent* (push completion instead of polling) is retained and extended; its *mechanism* (websockets) is withdrawn in favor of SSE. The durable-queue, idempotency, and offline-replay portions of `make-link-save-durable` are **unaffected and still required** — SSE streams the progress of work that still runs on the Redis queue.
- **Affected code (apply stage):** a new SSE controller + route (`text/event-stream`, owner-guarded, `Last-Event-ID` resume); `EnrichmentService` emits a stage event at each transition; the `CardGraduated`/Reverb/Echo client wiring (`@laravel/echo-react`, `laravel-echo`, `pusher-js`, `configureEcho`, `useEcho`, `routes/channels.php`, `config/reverb.php`, `config/broadcasting.php`) is removed or reduced to nothing; `Feed/Index.tsx` consumes an `EventSource` instead of `useEcho`; `AddCardModal.tsx` / feed add the optimistic card; `Feed/Index.tsx` load-more restyle.
- **Operational (carried from `make-link-save-durable`, re-verified here):** a worker MUST drain the `enrichment` (and `default`) queue in every environment — the local `pnpm dev` script was fixed to `queue:listen --queue=enrichment,default`; the prod worker (Coolify/Railway) remains a deploy requirement. Pending migrations MUST be applied on deploy (`add_idempotency_key_to_cards` had not been).
- **Non-goals:** the durable-save / idempotency / offline-replay mechanics (owned by `make-link-save-durable`); what counts as `complete` (owned by `craft-artifact-grade-feed`); the Effect.ts/XState client rewrite and styling-engine consolidation (owned by `frontend-stack-overhaul`). This change defines the **progress transport + optimistic client contract** only.
