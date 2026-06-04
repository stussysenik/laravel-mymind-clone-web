# Tasks — Stream enrichment progress via SSE

Legend: `[x]` done + verified (tests/build) · `[~]` code landed, runtime/deploy verification outstanding · `[ ]` not started

## 0. Pre-flight & operational (unblocks predictable enrichment)
- [x] 0.1 Apply the pending `add_idempotency_key_to_cards` migration (saves were 500'ing on a missing column; verified `Schema::hasColumn('cards','idempotency_key')` true).
- [x] 0.2 Fix the local dev worker to drain the enrichment queue: `pnpm dev` now runs `queue:listen --queue=enrichment,default` (was default-only, so `onQueue('enrichment')` jobs never ran).
- [~] 0.3 Re-assert the prod worker requirement: a long-running worker MUST drain `enrichment,default` on the Coolify/Railway deploy; document the exact process command. (Documented in design.md / README; the prod process itself is the user's deploy config.)
- [~] 0.4 Ensure pending migrations run on deploy (the idempotency migration had shipped in code but not been applied). (Deploy-step concern; local applied.)

## 1. SSE transport (`enrichment-progress-stream`)
- [x] 1.1 `GET /cards/stream` (`CardStreamController`) returns `text/event-stream`, owner-scoped via the session guard; unauthenticated requests rejected. (Test: 200 + `text/event-stream` for owner; guest redirected/rejected.)
- [x] 1.2 Streams a card's events only to its owner via `where('user_id', …)`; another user's transition is absent. (Test: user B's processing card absent from user A's stream.)
- [x] 1.3 Each event carries a stable `id` (`{cardId}:{stage}|{status}`); on (re)connect the server replays the current authoritative state of in-flight + recently-terminal cards within `replay_window`, so a missed graduation is delivered. (Test: recent terminal replayed on connect.)
- [x] 1.4 Bounded lifetime (`sse.max_lifetime`) + idle close (`sse.idle_timeout`) → browser `EventSource` auto-reconnects; php-fpm occupancy concern documented in design.md and `config/sse.php`.

## 2. Emit stage events from the pipeline
- [x] 2.1 DB-poll-backed stream emits a `card.progress` event at every `(stage,status)` change carrying `{cardId, stage, status, updatedAt}`; reads the same rows the worker writes (`metadata.enrichment_stage`). (Test: scraping stage emitted for an in-flight card.)
- [x] 2.2 `metadata.enrichment_stage` is the single source of truth — both the loaded modal and the stream read it; `embedding` aligned to the client's `extracting` via `normalizeEnrichmentStage`.
- [x] 2.3 Terminal `incomplete` and `failed` events emitted (`failed` = incomplete card carrying `enrichment_error`). (Test: errored card emits `stage:"failed"`.)

## 3. Optimistic client (`optimistic-save-ui`)
- [x] 3.1 Just-saved card inserted optimistically at the top of the feed before the response (`card-saved` handler); reconciles to the server card without a duplicate.
- [x] 3.2 `EventSource` consumes the stream; `applyStage` advances the displayed stage; monotonic `stageRank` guard prevents out-of-order/duplicate regression.
- [x] 3.3 Single idempotent reconciler (`graduatedRef` + `applyGraduation`) so optimistic + stream + poll converge to one card and never double-apply.
- [x] 3.4 Terminal `failed` settles to the existing calm failed/retry rendering (card + modal read the swapped-in card's `enrichment_error`); no banner.
- [x] 3.5 Poll demoted to a deep fallback: defers while the stream is live, otherwise retries until terminal within a generous wall-clock (fixes the old 10-try / ~35s give-up).

## 4. Live progress visibility (`enrichment-progress-visibility`)
- [x] 4.1 Detail modal stage indicator is driven by the live feed state (`activeCard` derives from `displayCards`, which `applyStage` updates) using the existing `ENRICHMENT_PROGRESS_STAGES` labels.
- [x] 4.2 Preview-card stage badge (`CardProcessingBadge`) reads the same live `metadata.enrichmentStage`, so it re-labels as the stage advances.

## 5. Pagination affordance (`feed-pagination-affordance`)
- [x] 5.1 Load-more restyled to the app's Tailwind/CSS-variable vocabulary; the undefined Tachyons classes (`pa3 br-pill b--black-10 bg-black-5`) removed. Has padding, rounded pill, border, hover, spinner, disabled state.
- [x] 5.2 Discoverable; shows remaining count, reflects loading (disabled + spinner), never double-fetches (`loadingMore`/`hasMore` guards), and renders an end-of-feed marker with the total.

## 6. Withdraw the websocket transport (supersede `realtime-card-graduation`)
- [x] 6.1 Removed the Echo client wiring: `@laravel/echo-react`, `laravel-echo`, `pusher-js` (package.json + lockfile), `configureEcho` (`app.tsx`), `useEcho` (`Feed/Index.tsx`).
- [x] 6.2 Removed the server websocket surface: `CardGraduated` demoted to a plain domain event (no `ShouldBroadcast`), `routes/channels.php` + the `channels:` wiring in `bootstrap/app.php` deleted, `config/reverb.php` deleted, `reverb` process dropped from `pnpm dev`, dead `CardChannelAuthTest` removed.
- [x] 6.3 `realtime-card-graduation`'s transport is superseded here — intent (push, don't poll) retained via SSE, mechanism withdrawn. (Noted in `make-link-save-durable` tasks 4.x.)

## 7. Verification
- [~] 7.1 Logged-in feed: SSE `EventSource` connects (200 `text/event-stream`), no 413. Backend proven by `EnrichmentStreamTest`; real-browser confirmation under a large cookie header still to run on a live stack.
- [~] 7.2 Save a YouTube link and a generic article: optimistic card appears; stage advances scraping→analyzing→extracting→complete live; media/title/tags land. (Re-run of the 2026-06-04 trace — runtime, needs the live stack + throwaway DB.)
- [~] 7.3 Kill the SSE connection mid-enrichment: client reconnects and still reaches terminal (server replay proven by 1.3 test; browser reconnect runtime-gated).
- [~] 7.4 Force a `failed` enrichment: card settles calmly with retry, no banner (terminal-failed emission proven by 2.3 test; visual runtime-gated).
- [x] 7.5 Frontend typecheck clean on changed files (`Feed/Index.tsx`, `semantic.ts`); production `vite build` green; backend suite green (97: 96 passed, 1 skipped — incl. SSE auth/ownership/resume, stage-emission, durable-save).
