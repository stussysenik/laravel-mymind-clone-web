# Design — restore-card-detail-media-and-progress-visibility

## Context

Presentation-only change in the Inertia/React layer. No backend, schema, or enrichment-pipeline work — every signal the UI needs is already serialized to the client:

| Signal | Source | Already on client? |
|---|---|---|
| `metadata.images: string[]` | `CardResource.php:22` → `metadata` | yes (`types.ts:36`) |
| `metadata.mediaTypes` / `videoPositions` | same metadata blob | yes |
| `metadata.processing`, `metadata.enrichmentStage` | same metadata blob | yes (`types.ts:65,84`) |
| `status: incomplete\|processing\|complete` | `CardResource.php:16` | yes (`types.ts:127,133`) |
| `getProcessingState(metadata)` | `semantic.ts:908` | yes (used by feed) |
| `ENRICHMENT_PROGRESS_STAGES` (labels) | `semantic.ts:371` | yes |
| `CardProcessingBadge` / `AnalyzingIndicator` / `TagShimmerPlaceholder` | `Components/` | yes (used by feed cards) |

The work is to make `CardDetailModal.tsx` and `ImageLightbox.tsx` *consume* these signals the way the old Redwood modal and the current feed cards already do.

## Why two capabilities, one change

They are independent in code (different JSX regions, different state) but share the same entry point (the detail modal) and the same "don't misrepresent a card" intent. Bundling keeps one review of the modal; sequencing (media viewer first) keeps each slice independently shippable and testable. If review wants them split, the two `specs/` folders already draw the seam.

## Key decisions

### D1 — Carousel index lives in the modal; lightbox owns a second, synced index

The modal holds `currentImageIndex` (which slide is shown inline). Opening the lightbox seeds it with that index; the lightbox then manages its **own** `index` so browsing full-screen is self-contained (this is exactly the bug today — the stub lightbox never had its own index). On lightbox close, the modal can adopt the lightbox's last index so the inline view reflects where the user stopped. Rationale: avoids prop-drilling a setter and a re-render storm on every full-screen arrow press; the two surfaces stay loosely coupled.

### D2 — `images` derivation is a small pure helper, unit-tested

Extract the "build ordered, de-duped image list from a card" logic (today inline at `CardDetailModal.tsx:127`, richer in old `eb7fa1b:230-242`) into a pure function (e.g. `resources/js/lib/cardImages.ts → cardImageList(card): string[]`). Pure → unit-testable without rendering, and reusable by both the modal and the lightbox. Mirrors the precedent set by `graphHitTest.ts` (pure helper extracted for the same reason in `fix-3d-pixel-precise-hover`).

Ordering rule (from the old modal): if `metadata.images[0]` exists and `imageUrl` is a non-Supabase/original frame distinct from it, prepend `imageUrl`; else use `metadata.images` as-is; else `[imageUrl]`; else `[]`.

### D3 — Video-slide detection is a pure predicate

`isVideoSlide(metadata, index): boolean` from `metadata.mediaTypes[index] === 'video'` or `metadata.videoPositions.includes(index)` (and reel-URL heuristic for index 0). Pure, unit-tested, shared by dots tint + slide badge.

### D4 — Three-state field rendering keyed off one derived enum

Define a single derived value in the modal — `progress = getProcessingState(card.metadata)` plus `card.status` — and render each field (tags, notes) through a 3-way switch:

```
state         tags region                     notes region
-----         -----------                     ------------
processing    <TagShimmerPlaceholder/>        "Fetching description…" (muted, animated)
complete+empty add-tag affordance / "No tags" "No notes yet."  (current behavior)
has-value     chips (current)                 note text (current)
```

"processing" = `progress !== 'idle'` OR `status !== 'complete'`. Using *both* guards against a card that is `status=processing` but whose `metadata.processing` flag was dropped, and vice-versa — belt and suspenders against the exact "looks empty" failure.

### D5 — Stage label comes from the existing vocabulary, not new strings

The header stage line reuses `AnalyzingIndicator showStage serverStage={metadata.enrichmentStage}` — the same component the feed badge uses — so the detail and preview can never disagree on wording, and the labels stay the canonical ones in `ENRICHMENT_PROGRESS_STAGES`.

## Risks & mitigations

- **Stuck/failed cards.** `getProcessingState` can return `slow` / `stuck` / `failed`. The 3-state switch treats `failed` as terminal: do **not** show "fetching…", fall back to the complete/empty rendering (a failed enrichment is "done, just empty"), honoring [[feedback_no_error_banners]] — no error UI, just the normal empty affordance. `slow`/`stuck` still read as processing (the work may yet complete).
- **Keyboard collisions.** `←` / `→` for the carousel must be suppressed while a title/note/tag input is focused or the lightbox is open (lightbox takes the keys). Guard on `editingTitle || editingNote || tagInput-focused || lightboxOpen`.
- **Index out of range** after metadata changes (re-enrichment swaps images). Clamp `currentImageIndex` to `[0, images.length-1]` on every render; reset to 0 on `card.id` change (the existing `:50-64` effect is the hook point).
- **Single source of truth drift.** Standard `Card.tsx` and `InstagramCard.tsx` must both delegate to `isCardProcessing` / `TagShimmerPlaceholder`; the parity task closes the gap that made website cards (theodinproject/plausible) progress "differently" from Instagram cards.

## Verification strategy

- Pure helpers (`cardImageList`, `isVideoSlide`) — Vitest/Jest unit tests, no DOM.
- Modal behavior — RTL tests: multi-image card renders dots = image count; arrow key advances index with wraparound; processing card shows shimmer not empty tags and "Fetching description…" not "No notes yet."; complete-empty card shows the current affordances; failed card shows no "fetching" copy.
- Lightbox — RTL: prev/next changes `src`; wraparound; `Esc` closes.
- Manual: open theodinproject / plausible immediately after add → stage visible, tags shimmer, description "fetching"; open a known Instagram carousel → all frames browsable inline and in lightbox.
