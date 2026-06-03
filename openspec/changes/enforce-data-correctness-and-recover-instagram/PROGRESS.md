# Progress Log

Append-only record of what actually shipped, in dependency order. Newest first.

---

## 2026-06-04 — Completeness status model (supersedes Phase 2's hard invariant)

**Problem observed (root-caused before any fix):** adding a post was "unpredictable" —
the user added an are.na link and it vanished. Two converging bugs:

1. **Auto-archive trap** — `SaveCardAction` set `archived_at = now()` on any card whose
   scrape returned no title/image. The feed filters `whereNull('archived_at')`, so cards
   that failed to scrape (are.na is SSR + bot-blocking → no OG metadata) silently
   disappeared into the archive.
2. **Dead feedback path** — `AddCardModal` dispatched a `card-saved` event, but the feed
   listener that used to optimistically insert + toast was removed across commits
   `6ee75db` → `8f2210b`. No optimistic insert, no toast, no signal.

### Decision (amends Phase 2)

The original Phase 2 proposed a **hard DB CHECK invariant** that makes an incomplete card
*impossible to store*. We deliberately **replaced** that with a softer, more useful model
(user's call): a card is never rejected or lost — instead completeness is a **first-class,
queryable status**:

```
cards.status: 'incomplete' | 'processing' | 'complete'

Feed (grid):   status = 'complete'          ← protected; every visible post has full metadata
Ledger (toggle): no status filter           ← "Show incomplete" reveals everything
Enrichment:    fills title/image → 'complete'  (graduates)
Self-healing:  cards:autocomplete sweep retries incomplete / stuck-processing cards
```

Rationale: an are.na link that won't scrape should still **save** (and auto-complete in the
background), not fail. Five-layer "impossible to violate" is the wrong guarantee here;
"never silently lost, and the feed the user sees is always complete unless they opt in" is
the right one.

### Shipped

Backend (all TDD-covered, **82 tests green**, 8 new in `tests/Feature/CardCompletenessTest.php`):
- Migration `2026_06_04_000000_add_status_to_cards.php` — adds `status` (default `complete`),
  composite index `(user_id, status)`, DB-agnostic PHP backfill via the model helper.
- `Card::determineStatus()` — single source of completeness truth; `scopeComplete()`.
- `SaveCardAction` — **never auto-archives**; sets `status` (complete | processing | incomplete).
- `EnrichmentService` — marks `processing`, then graduates to `complete` (or settles `incomplete`).
- `EnrichCardJob` — `tries`/`backoff`/`timeout` + `failed()` resets stuck `processing` (thread cleanup).
- `cards:autocomplete` command + 5-min schedule (`withoutOverlapping`) — self-healing retry sweep.
- `SearchService` + `CardApiController` — protected feed by default; `include_incomplete=1` for the ledger.
- `CardResource` exposes `status`.
- `ScraperService` — real browser UA + twitter-card / `name=` / entity-decode fallbacks (the are.na fix).

Frontend (typecheck-clean on touched files; bundle builds):
- `AddCardModal` — "Saved to your mind" toast on save.
- `Feed/Index` — restored `card-saved` optimistic insert; **poll-until-complete + "X is ready"
  toast** (notify-when-finished), with timer cleanup on unmount; "Complete only / Showing all"
  binary toggle; `StatusPill` badges (Enriching… / Incomplete) in grid + list.
- Mobile-first masonry: **1 column default**, grows at 30/60/80em (Tachyons breakpoints).

### Not yet done (blocked / next sessions)

- **Prod migration + live browser verify** — local app tunnels to the prod Hetzner `byoa` DB;
  the additive migration must be applied there before the live add flow can be browser-verified.
  Needs go-ahead (mutates prod, though additive + reversible).
- **C** — immersive detail view (vertical, ←/→ tab-through, image zoom) — Redwood parity.
- **D** — graph view: fix 3D or graceful fallback.
- **E** — tag click → headless same-tag search.
