# card-detail-media-viewer Specification

## Purpose

Restores individual per-image viewing of multi-image posts (Instagram carousels, multi-image tweets, any card whose `metadata.images` holds more than one frame) inside the card detail modal, and repairs the full-screen image lightbox so it can actually browse. Single-image and no-image cards are unaffected. Consumes only client data already present (`metadata.images`, `metadata.mediaTypes`, `metadata.videoPositions`, `imageUrl`).

## Requirements

### Requirement: Detail modal renders a per-image carousel

The card detail modal MUST build an ordered, de-duplicated list of image URLs for the open card and render the image at the active index, rather than always rendering the single `imageUrl`. The list MUST be derived by a pure, unit-tested helper (e.g. `cardImageList(card)`): when `metadata.images` is non-empty, use it, prepending `imageUrl` only when `imageUrl` is a distinct non-persisted/original frame not already first; when `metadata.images` is empty, use `[imageUrl]`; when there is no image, the list is empty and the existing no-image rendering applies. The active index MUST reset to `0` whenever the open card changes, and MUST be clamped to `[0, list.length - 1]` on every render.

#### Scenario: A multi-image carousel exposes every image

- **GIVEN** a card whose `metadata.images` contains 4 distinct URLs,
- **WHEN** the detail modal opens,
- **THEN** the modal renders the first image as the active slide,
- **AND** carousel navigation chrome (prev/next + a 4-dot strip) is present,
- **AND** advancing through the carousel can display each of the 4 images individually.

#### Scenario: A single-image card is unchanged

- **GIVEN** a card with exactly one image (`metadata.images` empty or length 1),
- **WHEN** the detail modal opens,
- **THEN** the single image renders with no prev/next controls and no dots strip.

#### Scenario: Active index resets when switching cards

- **GIVEN** the modal is showing slide 3 of card A,
- **WHEN** the modal is reused to open card B,
- **THEN** card B renders at slide 0, not slide 3.

### Requirement: Carousel navigation controls

When the derived image list has more than one image, the modal MUST render floating previous/next controls and a clickable dots strip, and MUST support keyboard `ArrowLeft` / `ArrowRight` navigation while the modal is focused and no text field is being edited and the lightbox is closed. Navigation MUST wrap around (next from the last slide goes to the first; previous from the first goes to the last). Clicking a dot MUST jump directly to that slide.

#### Scenario: Next wraps from last to first

- **GIVEN** a 3-image carousel showing slide index 2 (the last),
- **WHEN** the user activates "next",
- **THEN** the carousel shows slide index 0.

#### Scenario: Dot jumps to a specific slide

- **GIVEN** a 5-image carousel showing slide index 0,
- **WHEN** the user clicks the 4th dot,
- **THEN** the carousel shows slide index 3.

#### Scenario: Arrow keys are suppressed while editing

- **GIVEN** a multi-image card with the title or note field in edit mode,
- **WHEN** the user presses `ArrowRight`,
- **THEN** the carousel index does not change (the keystroke belongs to the text field).

### Requirement: Full-screen lightbox browses images

Clicking the active slide MUST open the full-screen `ImageLightbox` seeded at the current carousel index. The lightbox MUST own an internal index so that its previous/next buttons and `ArrowLeft` / `ArrowRight` keys change the displayed image (with wraparound), and `Escape` closes it. While the lightbox is open it owns arrow-key navigation; the underlying modal carousel MUST NOT also move. On close, the modal's active index MAY adopt the lightbox's last index so the inline slide reflects where the user stopped.

#### Scenario: Lightbox next changes the displayed image

- **GIVEN** the lightbox is open at image index 0 of a 3-image post,
- **WHEN** the user activates "next" (button or `ArrowRight`),
- **THEN** the lightbox displays image index 1.

#### Scenario: Lightbox opens at the slide that was clicked

- **GIVEN** the modal carousel is on slide index 2,
- **WHEN** the user clicks the active slide,
- **THEN** the lightbox opens showing image index 2.

#### Scenario: Escape closes the lightbox

- **GIVEN** the lightbox is open,
- **WHEN** the user presses `Escape`,
- **THEN** the lightbox closes and the detail modal remains open.

### Requirement: Per-slide video indicators

A slide identified as a video frame MUST be marked as such. A slide at index `i` is a video when `metadata.mediaTypes[i] === 'video'` or `metadata.videoPositions` includes `i` (index 0 additionally counts as video for reel URLs), determined by a pure, unit-tested predicate. A video slide MUST render a "Video (thumbnail)" indicator over the image, and its corresponding dot MUST be visually distinguished (orange tint) from image dots.

#### Scenario: A video slide is marked

- **GIVEN** a carousel where `metadata.mediaTypes` is `['image','video','image']`,
- **WHEN** the user navigates to slide index 1,
- **THEN** that slide shows the "Video (thumbnail)" indicator,
- **AND** the second dot is rendered in the video (orange) style.

#### Scenario: Image slides are not marked as video

- **GIVEN** the same carousel,
- **WHEN** the user views slide index 0,
- **THEN** no video indicator is shown for that slide.
