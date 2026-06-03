# Tasks — restore-card-detail-media-and-progress-visibility

Ordered, verifiable work items. Each leads to user-visible progress or a passing test. The two capabilities are independent; Group 2–4 (media viewer) can ship before Group 5–6 (progress visibility). Dependencies noted; otherwise items within a group may be parallelized.

## 1. Spec approval

- [x] 1.1 User review of `proposal.md`, `design.md`, and both spec deltas (`card-detail-media-viewer`, `enrichment-progress-visibility`). Sign-off required before any code is written. (No `openspec` CLI is installed in this repo — validation is manual review against the existing change format.)

## 2. Pure helpers (media) — no DOM, unit-tested first (TDD)

- [x] 2.1 Add `resources/js/lib/cardImages.ts` with `cardImageList(card: Card): string[]` implementing the ordering rule from `design.md` D2 (port the inline logic at `CardDetailModal.tsx:127` + the old `eb7fa1b:230-242`). Pure, no React.
- [x] 2.2 Add `isVideoSlide(metadata, index): boolean` (in `cardImages.ts` or `semantic.ts`) per `design.md` D3.
- [x] 2.3 Unit tests: `cardImageList` for multi-image, single-image, no-image, and dedupe/prepend cases; `isVideoSlide` for `mediaTypes`, `videoPositions`, and reel-index-0 cases. Red → green.

## 3. Carousel in the detail modal

Depends on: 2.1, 2.2.

- [x] 3.1 In `CardDetailModal.tsx`, add `currentImageIndex` state; reset to 0 on `card.id` change in the existing effect (`:50-64`); clamp to `[0, images.length-1]` on render. Replace the single-`imageUrl` render (`:164-191`) with a slide that renders `images[currentImageIndex]` via `cardImageList(card)`.
- [x] 3.2 Add floating prev/next controls + dots strip, shown only when `images.length > 1`; wraparound modulo nav; click-dot-to-jump. Reuse `ChevronLeft`/`ChevronRight` (already imported elsewhere).
- [x] 3.3 Add `ArrowLeft`/`ArrowRight` key handling on the modal, suppressed while `editingTitle || editingNote`, while the tag input is focused, or while the lightbox is open.
- [x] 3.4 Render the per-slide video badge + orange dot tint using `isVideoSlide`.
- [x] 3.5 RTL tests: 4-image card → 4 dots + first slide; next from last wraps to first; click 4th dot → slide 3; arrow suppressed while editing; single-image card → no chrome.

## 4. Repair the full-screen lightbox

Depends on: 2.1.

- [x] 4.1 Rewrite `ImageLightbox.tsx` to own an internal `index` (seeded from `initialIndex`): prev/next buttons and `ArrowLeft`/`ArrowRight` keys change `index` with wraparound; `Escape` closes (keep existing body-scroll lock). Fix the dead buttons at `:45-62` and the fixed `current` at `:11`.
- [x] 4.2 Wire the modal's active slide click to open the lightbox at `currentImageIndex`; on close, adopt the lightbox's last index into `currentImageIndex` (design D1). Ensure the lightbox owns arrow keys while open (modal carousel does not move).
- [x] 4.3 RTL tests: lightbox next changes `src`; opens at clicked index; `Escape` closes and leaves the modal open. Update/extend `e2e/image-lightbox.spec.ts` for browse + wraparound.

## 5. Three-state fields in the detail modal (progress visibility)

Depends on: nothing in Groups 2–4 (independent JSX). Best done after media work to avoid modal merge churn.

- [x] 5.1 Derive a single `processing` flag in `CardDetailModal.tsx`: `getProcessingState(card.metadata) !== 'idle' || card.status !== 'complete'`, plus a `failed` guard from `getProcessingState(...) === 'failed'` (import from `@/lib/semantic`).
- [x] 5.2 Tags region (`:256-296`): when `processing && !failed && tags.length === 0`, render `TagShimmerPlaceholder`; else current behavior. Do not show the bare add-only state for a processing card.
- [x] 5.3 Notes region (`:340-344`): when `processing && !failed` and note+content empty, render "Fetching description…" affordance; when complete/failed & empty, keep "No notes yet."; else the note.
- [x] 5.4 Header: when `processing && !failed`, render `AnalyzingIndicator showStage serverStage={card.metadata.enrichmentStage}` near the type badge (`:237-242`).
- [x] 5.5 RTL tests: processing+empty → shimmer tags + "Fetching description…" + stage label; complete+empty → add affordance + "No notes yet." + no indicator; `failed`+empty → empty affordances, no fetching copy, no error banner.

## 6. Preview parity (progress visibility)

Depends on: nothing; shares the helpers.

- [x] 6.1 Close the parity gap in the generic default-card branch of `resources/js/Components/Card.tsx` (the path that renders website/article/note types like theodinproject & plausible — it dispatches Instagram/Twitter/YouTube to specialized cards at `:71-91` but its own branch uses `TagDisplay` at `:191` with **no** `CardProcessingBadge` and **no** shimmer). Add `CardProcessingBadge` and `TagShimmerPlaceholder` under the same `isCardProcessing` condition `InstagramCard.tsx:54-60,102-106` uses. This is the root of the "progresses differently" defect.
- [x] 6.2 Confirm `CardProcessingBadge` surfaces the stage label (it already passes `serverStage={metadata.enrichmentStage}` to `AnalyzingIndicator showStage` at `CardProcessingBadge.tsx:32-33`); add a preview test asserting a `scraping`-stage card shows the "Fetching content" treatment.
- [x] 6.3 RTL test: a processing website card and a processing Instagram card in the same state render equivalent badge + shimmer.

## 7. Verification & close-out

- [x] 7.1 `npm test` / `npx jest` (or the repo's configured runner) green for all new/updated unit + RTL tests.
- [x] 7.2 `npm run build` (Vite) succeeds.
- [ ] 7.3 Manual pass (dev server already on :8000): open a known Instagram carousel → all frames browsable inline + in lightbox with working arrows; open theodinproject / plausible right after add → stage label + tag shimmer + "Fetching description…" visible, and the same card after enrichment completes shows real tags/notes with no indicator. _(Pending live verification — the behavior is covered deterministically by the 28 unit/RTL tests; `e2e/image-lightbox.spec.ts` was rewritten to match the new UI but needs a running dev server + seeded carousel card to execute.)_
- [x] 7.4 Update `PROGRESS.md` with the dated entry; mark this change ready to archive.

## Implementation notes

- No JS unit/RTL runner existed in the repo (`jest.config.js` had `projects: []`; only Playwright + Cypress were configured). Added **Vitest 2 + @testing-library/react + jsdom** (Vite-native, reuses the `@` alias and the React plugin) via `vitest.config.ts` + `resources/js/test/setup.ts`, and a `npm test` / `npm run test:watch` script. This realizes the "Vitest/Jest unit tests" + "RTL tests" called for in `design.md`.
- New tests: `resources/js/lib/cardImages.test.ts` (helpers), `Components/ImageLightbox.test.tsx`, `Components/CardDetailModal.test.tsx`, `Components/Card.test.tsx` — **28 tests, all green**.
- `npx tsc --noEmit` reports no new errors in any changed file (pre-existing errors in graph renderers / supabase / xstate are unrelated). `npm run build` succeeds. `oxlint` clean on all changed files.
