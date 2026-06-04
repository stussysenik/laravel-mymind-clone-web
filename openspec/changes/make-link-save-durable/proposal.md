## Why

Adding a link is the single most sacred action in BYOA — it is the entire point of the product. Today it is **not actually asynchronous and not fault-tolerant**, despite appearing so. A live trace of the save path on 2026-06-04 confirmed three structural problems:

**1. "Async" enrichment runs inside the HTTP request.** `QUEUE_CONNECTION=sync` (`.env`) means `dispatch(new EnrichCardJob(...))` in `SaveCardAction` executes the job **inline, in the same request**, before the response returns. On top of that, `ScraperService::scrape($url)` is called **synchronously** in `SaveCardAction::execute()` (`app/Actions/SaveCardAction.php`). So the `await axios.post('/api/cards')` in `AddCardModal` blocks on the *entire* enrichment pipeline (scrape → `EnrichCardJob` → classify / screenshot / embedding) over one connection while the button shows "Saving…".

**2. Backgrounding or killing the app loses the work.** Because the slow work is tied to the request, if the user closes the tab, backgrounds the PWA, or the mobile browser suspends the page during "Saving…", the request aborts and the job dies mid-flight — leaving a card stuck in `processing`. The only thing that rescues it is the `cards:autocomplete` reconciler running every 5 minutes (`routes/console.php`), which is a coarse polling backstop, not a guarantee, and it is currently doing work the happy path should never have dropped.

**3. There is no durability before the server acknowledges, and no real-time completion signal.** There is no service worker (`navigator.serviceWorker` appears only in a one-off devtools eval in a spec), so a save that fails to reach the server — flaky connection, app killed before the 201 — is simply lost. And once enrichment *does* finish server-side, the feed learns about it only by **polling** (the `card-saved` CustomEvent + poll-until-complete in `Feed/Index.tsx`), not by an event.

The product bar the user set is "top 1% of product": once **Save** is acknowledged, completion must be the server's promise to keep, the operation must converge to exactly one card no matter how many times it is retried, and the work must finish even if the client never comes back. That is durability + idempotency + event-driven completion — a well-understood pattern this codebase does not yet implement.

## What Changes

### New — `durable-link-save`
Make the write path a fast, durable acknowledgment and push all slow work into a real async job.

- **Switch the queue off `sync` to a durable Redis-backed connection** with a running `queue:work` worker. A dispatched job is committed before the response returns and survives the client disconnecting.
- **`store` does the minimum:** persist the card row (`processing`) + enqueue, then return `201` in well under request-timeout territory. Move `ScraperService::scrape()` **out of the request and into `EnrichCardJob`**.
- **Idempotency:** a deterministic idempotency key (`hash(user_id + normalized_url)`) with a unique constraint, so double-submits, retries, and offline replays converge to **one** card rather than duplicates.
- **No zombie states:** `EnrichCardJob` (and the screenshot / classify / embedding steps it leads to) become idempotent and retryable with bounded `$tries` + `backoff()`, and a `failed()` handler that **settles status to `incomplete`** instead of leaving a card permanently in `processing`. The `cards:autocomplete` reconciler is retained as a last-resort safety net, not the primary path.

### New — `offline-save-resilience`
Guarantee the save survives the hardest case: the client dying before the server acknowledges.

- Register a **service worker** with a **Background Sync** queue. When a save cannot reach the server (offline, app killed mid-request), it is enqueued in the service worker and **replayed automatically when connectivity returns** — even after a cold app restart.
- Replays carry the same idempotency key, so a save can fire any number of times and still produce exactly one card. The UI reflects a "queued, will save" state distinct from a hard error.

### New — `realtime-card-graduation`
Replace polling with an event so the feed updates the instant enrichment completes.

- When a card graduates (`processing → complete` / `incomplete`), the server **broadcasts a completion event** over the Redis-backed broadcast channel; the feed **subscribes** and migrates the card group → wall on receipt, removing the poll-until-complete loop. Polling remains only as a degraded fallback when the live channel is unavailable.

## Impact

- **Affected specs:** `durable-link-save` (new), `offline-save-resilience` (new), `realtime-card-graduation` (new). Cross-references `incomplete-card-grouping` (optimistic add/migration already specced there), and the pending `effect-server-sync` + `xstate-ui-controllers` capabilities in `frontend-stack-overhaul`, which own the **client-side** consumption of these events (deterministic save/processing state and typed retry). This change defines the **server + transport contract**; it does not redefine those client capabilities.
- **Affected code (apply stage):** `config/queue.php` + `.env` (`QUEUE_CONNECTION=redis`), `app/Actions/SaveCardAction.php` (move scrape out, add idempotency key), `app/Http/Controllers/Api/CardApiController.php` (`store` returns fast), `app/Jobs/EnrichCardJob.php` + `CaptureScreenshotJob` / `ClassifyCardJob` / `GenerateEmbeddingJob` (idempotent, `$tries`, `backoff`, `failed`), a migration adding the idempotency column + unique index, `config/broadcasting.php` + a `CardGraduated` broadcast event, a new service worker + registration, `resources/js/Components/AddCardModal.tsx` (Background Sync registration + queued state), `resources/js/Pages/Feed/Index.tsx` (subscribe instead of poll).
- **Deployment dependency:** requires a Redis service and a long-running `queue:work` worker process on the Coolify/Railway deploy (and a broadcast transport — Laravel Reverb or Redis pub/sub). This is the one non-trivial infra change and is called out in `design.md`.
- **Non-goals:** the Effect.ts / XState client rewrite (owned by `frontend-stack-overhaul`); the UnoCSS/Tailwind styling consolidation (owned by `frontend-stack-overhaul`'s `unocss-design-system`); authenticated scraping; changes to what counts as `complete` (owned by `craft-artifact-grade-feed`).
