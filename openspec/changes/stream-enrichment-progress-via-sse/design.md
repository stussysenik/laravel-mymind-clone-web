# Design — Stream enrichment progress via SSE

## Context

Enrichment runs asynchronously on a Redis queue (owned by `make-link-save-durable`). The open question this change answers is purely **how the result and the in-between progress get back to the browser**, and **how the client renders that deterministically**. The previously-chosen mechanism (Laravel Reverb websockets + a queued `CardGraduated` broadcast) was verified non-functional on a real session (see proposal, runtime trace 2026-06-04).

## Decision 1 — SSE over websockets (Reverb)

**Chosen: Server-Sent Events** (`text/event-stream` over an authenticated HTTP `GET`).

| Force | Websockets (Reverb) | SSE |
| --- | --- | --- |
| Cookie-heavy handshake | **Fails** — upgrade request exceeds Reverb `max_request_size` (10 KB) → HTTP 413, observed | Ordinary HTTP GET, subject to standard nginx header buffers (already raised in a prior fix) |
| Extra process | Requires `reverb:start` alive on :8080 (it had died in the dev stack) | None — served by the existing PHP app |
| Direction needed | Bidirectional (we only need server→client) | **Unidirectional, exactly the shape of the problem** |
| Delivery of the event | Queued broadcast job; needs a worker on `default`; piled up unconsumed | App writes to the stream directly; backed by the same DB/Redis the worker already updates |
| Resume after drop | Pusher reconnect, no app-level replay of missed transitions | `Last-Event-ID` → replay missed stage transitions from the card's current/recorded state |
| Auth | Per-channel signed `/broadcasting/auth` (the UUID-cast bug lived here) | Normal session guard on the route; owner filter in the query |

The only real cost of SSE is one held connection per open tab and the classic HTTP/1.1 six-connection cap. That is acceptable for a single-feed app and is noted as a constraint below.

**Withdrawn:** `@laravel/echo-react`, `laravel-echo`, `pusher-js`, `configureEcho`, `useEcho`, `routes/channels.php`, `config/reverb.php`, and the `ShouldBroadcast` `CardGraduated` path. Their intent (push, don't poll) is preserved by SSE.

## Decision 2 — Emit at every stage, not only at graduation

The pipeline already transitions `metadata.enrichment_stage` through `scraping → analyzing → embedding → complete`. Today only the terminal `CardGraduated` fires. This change emits a progress event **at each transition** so the stream is continuous and the UI is deterministic rather than "spinner, then suddenly done."

Canonical, ordered stage vocabulary (single source of truth, reused by `enrichment-progress-visibility`'s `ENRICHMENT_PROGRESS_STAGES`):

```
queued → scraping → analyzing → embedding → complete
                                          ↘ incomplete   (settled, not enough signal)
                                          ↘ failed       (terminal error, calm fallback)
```

Each emitted event: `{ cardId, stage, status, updatedAt }`. The client maps `stage` to its existing human label ("Fetching content", "Analyzing with AI", "Extracting insights", "Finalizing").

## Decision 3 — Optimistic UI owns the in-flight card; the stream reconciles it

Three signals can describe the same card: the optimistic local insert, the SSE stream, and the deep-fallback poll. They MUST converge to one card.

- **Identity:** the existing idempotency key (`hash(user_id + normalized_url)`) is the merge key; a server `cardId` replaces the optimistic placeholder on first authoritative signal.
- **Ordering:** stage advancement is monotonic — a later event never regresses the displayed stage below an earlier one (guard against out-of-order/duplicate delivery).
- **Whichever-wins:** stream and poll route through one idempotent reconciler (the existing `graduatedRef`-style guard generalized to stage updates), so neither double-applies.
- **Poll demotion:** poll becomes a deep fallback only when `EventSource` cannot be established at all, and it MUST keep retrying until terminal (fixing the current ~35s give-up).

## Decision 4 — Never a black-box label

Every in-flight card shows a **named** state from the vocabulary above, advancing live. Terminal `failed` settles to the calm complete/empty rendering with a **retry** affordance — no error banner, no permanent "processing." This is the deterministic, expressive behavior the user asked for.

## Constraints / risks

- **HTTP/1.1 connection cap:** one SSE connection per tab; fine for one feed. If multiple long-lived streams are ever needed, multiplex over a single `EventSource`.
- **PHP worker model:** a held SSE request occupies a php-fpm/served worker for its lifetime. Bound the stream lifetime (idle timeout + client `EventSource` auto-reconnect) and/or run it on a separate connection budget; documented as an apply-stage concern.
- **Still depends on the queue worker:** SSE only *reports*; enrichment still runs on the Redis `enrichment` queue. The worker-must-run operational requirement from `make-link-save-durable` is unchanged and re-asserted here.
