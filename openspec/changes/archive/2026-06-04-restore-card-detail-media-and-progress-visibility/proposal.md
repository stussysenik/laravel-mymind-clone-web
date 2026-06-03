# Restore immersive per-image card detail + enrichment progress visibility

## Why

Two related regressions landed in the Redwood → Laravel/Inertia port. Both make a saved post look like *less* than it is, and both were richer in the version that shipped before the port.

### 1. Multi-image posts collapsed to a single cropped thumbnail

The old Redwood `CardDetailModal` (`web/src/components/CardDetailModal/CardDetailModal.tsx` at commit `eb7fa1b`, lines `226-290` + `934-1020`) was a platform-aware media viewer. For an Instagram carousel or a Twitter multi-image post it built an ordered `images` array from `metadata.images`, tracked a `currentImageIndex`, and rendered **each image as an individual slide**: floating prev/next chevrons (wraparound), a clickable dots strip at the bottom (orange-tinted on video slides), per-slide video indicators, and a click-to-open full-screen `ImageLightbox`. Each picture in a post was its own view.

The current `resources/js/Components/CardDetailModal.tsx` computes the `images` array (`:127`) **but never uses it** — it always renders the single `card.imageUrl` (`:164-191`) with a basic expand/collapse toggle. There is no per-image navigation, no dots, no video indicators. A 10-image Instagram carousel shows exactly one cropped frame.

Worse, the surviving `resources/js/Components/ImageLightbox.tsx` is a degraded stub: `current` is fixed to `images[initialIndex]` (`:11`) and the prev/next buttons (`:45-62`) only call `stopPropagation()` — **they do not change the displayed image**. The lightbox can open but cannot browse.

This is the "different concept of UI" the user is asking to restore: individual views of the image content of Instagram / multi-image posts, the way it worked before.

### 2. A still-enriching card looks like an empty, finished card

`CardDetailModal.tsx` uses **no** enrichment/processing state at all. While a freshly-added card is still being scraped/classified:

- The tags row (`:256-296`) renders an empty list plus an "Add tag…" input — indistinguishable from a card that genuinely has no tags.
- The notes block (`:340-344`) renders the literal string **"No notes yet."** — indistinguishable from a card whose description is still being fetched.

So when the user adds a link (the recently-added **theodinproject** and **plausible analytics** posts are the live example) and opens it before enrichment finishes, the detail view asserts "no tags, no notes" when the truth is "fetching tags…, fetching description…". The incremental progression that the preview cards already hint at is **invisible in the detail view**, and even on the preview it does not name the exact stage in progress.

The signals to fix this already exist and are already shipped to the client: `getProcessingState(metadata)` (`resources/js/lib/semantic.ts:908`), the labelled `ENRICHMENT_PROGRESS_STAGES` ("Queued", "Fetching content", "Analyzing with AI", "Extracting insights", "Finalizing", `semantic.ts:371-401`), the card-level `status` enum (`incomplete | processing | complete`, surfaced by `CardResource.php:16`), and the reusable `CardProcessingBadge` / `AnalyzingIndicator` / `TagShimmerPlaceholder` components used by the feed cards. The detail modal simply never adopted them, and the feed badge does not name the active stage.

This aligns with the project's stated invariant ([[project_completeness_model]]): a post never gets lost and is never misrepresented. An enriching card silently shown as "empty" is a misrepresentation.

## What Changes

This change has **two capability deltas**, sequenced so the media viewer (higher user-visible value, self-contained) lands first.

### Capability `card-detail-media-viewer` — restore individual per-image views

- **Detail modal renders an image carousel, not a single thumbnail.** Build an ordered, de-duplicated `images` list (`metadata.images` preferred, `imageUrl` as first/fallback frame) and render the slide at `currentImageIndex`. Reset the index when the open card changes.
- **Carousel navigation.** When `images.length > 1`: floating prev/next controls with wraparound, a clickable dots strip to jump to any slide, and `←` / `→` keyboard navigation while the modal is focused and not editing a field.
- **Working full-screen lightbox.** Clicking the active slide opens `ImageLightbox` at the current index. The lightbox owns its own internal index; its prev/next buttons and `←` / `→` keys actually change the displayed image (wraparound); `Esc` closes; on close the modal's `currentImageIndex` stays in sync.
- **Per-slide video indicators.** Slides identified as video (via `metadata.mediaTypes` / `metadata.videoPositions`, mirroring the old `isVideoSlide`) show a "Video (thumbnail)" badge and an orange-tinted dot.
- **Single-image and no-image cards are unaffected** — they render exactly as today (one image, no carousel chrome; or the existing `ImageOff` / placeholder).

### Capability `enrichment-progress-visibility` — "fetching" must never read as "empty"

- **Detail modal shows the active enrichment stage.** When the card is not idle/complete (`getProcessingState(metadata) !== 'idle'` or `status !== 'complete'`), surface the current stage by label (e.g. "Analyzing with AI") near the header, reusing `AnalyzingIndicator` with `showStage`.
- **Tags field distinguishes three states.** *Processing* → a shimmer / "Finding tags…" placeholder (`TagShimmerPlaceholder`). *Complete with no tags* → the existing add-tag affordance / "No tags yet". *Has tags* → unchanged. A processing card MUST NOT render the bare empty-with-add-input state that implies "no tags".
- **Notes/description field distinguishes the same three states.** *Processing* with empty note/description → "Fetching description…" affordance. *Complete & empty* → the existing "No notes yet." *Has note* → unchanged.
- **Preview cards name the exact stage.** The feed `CardProcessingBadge` reflects the specific in-progress stage label (not a generic spinner), and the standard `Card.tsx` preview reaches parity with `InstagramCard.tsx` so every still-processing preview shows the tag shimmer.
- **One source of truth.** Preview and detail derive processing state from the same `getProcessingState` + `status` helpers — no second, divergent notion of "is this card done".

### Out of scope (this change)

- Rebuilding the full platform-specific *tweet* layout (avatar header + serif body + link-preview card) from the old modal. Restoring the **image carousel + lightbox + video indicators** is the user-requested core; the Twitter multi-image **grid** is a SHOULD, the full tweet chrome is deferred.
- Any change to the enrichment pipeline, queue, or stage semantics. This is presentation-only — it consumes signals the backend already emits.
- The `←` / `→` tab-through **between different posts** (slice C's cross-card navigation). This change is about images *within* one post; cross-post navigation can be a follow-on.
