# enrichment-progress-visibility Specification

## Purpose

Ensures a card that is still being enriched is never presented as a finished, empty card. The detail modal and the preview cards surface the active enrichment stage and render per-field "fetching" states for tags and notes/description, so an in-progress field reads as "fetching…" and never as "none". Derives state from the existing single source of truth (`getProcessingState(metadata)` and the card-level `status` enum) and reuses existing components (`AnalyzingIndicator`, `TagShimmerPlaceholder`). No backend or pipeline change.

## Requirements

### Requirement: Detail modal surfaces the active enrichment stage

When the open card is not idle/complete — that is, `getProcessingState(card.metadata) !== 'idle'` OR `card.status !== 'complete'` (and the state is not terminal `failed`) — the detail modal MUST display the current enrichment stage by its canonical label (from `ENRICHMENT_PROGRESS_STAGES`, e.g. "Fetching content", "Analyzing with AI", "Extracting insights", "Finalizing"), reusing `AnalyzingIndicator` with `showStage` and `serverStage={card.metadata.enrichmentStage}`. A card that is idle/complete MUST NOT show any stage indicator.

#### Scenario: An enriching card names its stage

- **GIVEN** a freshly-added card with `metadata.processing === true` and `metadata.enrichmentStage === 'analyzing'`,
- **WHEN** the user opens its detail view,
- **THEN** the modal shows a progress indicator labelled "Analyzing with AI".

#### Scenario: A complete card shows no stage indicator

- **GIVEN** a card with `status === 'complete'` and no processing flag,
- **WHEN** the user opens its detail view,
- **THEN** no enrichment stage indicator is rendered.

### Requirement: Tags field distinguishes fetching from none

The detail modal's tags region MUST render three distinct states. While the card is processing (per the definition above) and has no tags yet, it MUST render a fetching placeholder (`TagShimmerPlaceholder` / "Finding tags…") and MUST NOT render the bare empty add-tag-only state that implies the card has no tags. When the card is complete (or terminal) and has no tags, the existing add-tag affordance / "No tags yet" applies. When the card has tags, they render as today.

#### Scenario: Processing card shows a tag shimmer, not an empty list

- **GIVEN** a processing card with an empty `tags` array,
- **WHEN** the user opens its detail view,
- **THEN** the tags region shows the fetching/shimmer placeholder,
- **AND** does not present only the "Add tag…" input as if no tags exist.

#### Scenario: Completed card with no tags shows the add affordance

- **GIVEN** a card with `status === 'complete'` and an empty `tags` array,
- **WHEN** the user opens its detail view,
- **THEN** the tags region shows the add-tag affordance (no shimmer).

### Requirement: Notes/description field distinguishes fetching from none

The detail modal's notes/description region MUST distinguish the same three states. While the card is processing and has no note/description yet, it MUST show a "Fetching description…" affordance instead of the literal "No notes yet." When the card is complete (or terminal) and empty, the existing "No notes yet." applies. When a note exists, it renders as today.

#### Scenario: Processing card shows "Fetching description…"

- **GIVEN** a processing card whose `metadata.note` and `content` are empty,
- **WHEN** the user opens its detail view,
- **THEN** the notes region reads "Fetching description…" (or an equivalent in-progress affordance),
- **AND** does not read "No notes yet."

#### Scenario: Completed empty card reads "No notes yet."

- **GIVEN** a complete card with no note,
- **WHEN** the user opens its detail view,
- **THEN** the notes region reads "No notes yet."

### Requirement: Terminal-failed cards do not show fetching copy

A card whose enrichment is terminal-failed (`getProcessingState` returns `failed`) MUST NOT show any "fetching…" copy or stage indicator; it MUST fall back to the complete/empty renderings (add-tag affordance, "No notes yet."). No error banner or failure message is shown, consistent with the project's no-error-banner rule.

#### Scenario: Failed enrichment falls back to empty affordances

- **GIVEN** a card with `metadata.enrichmentError` set (state `failed`) and empty tags and note,
- **WHEN** the user opens its detail view,
- **THEN** the tags region shows the add-tag affordance and the notes region reads "No notes yet.",
- **AND** no "fetching…" text, stage indicator, or error message is shown.

### Requirement: Preview cards name the exact stage and shimmer consistently

Preview (feed) cards MUST reflect the specific in-progress enrichment stage rather than a generic spinner, and every still-processing preview MUST show the tag shimmer. The standard `Card.tsx` preview MUST reach parity with `InstagramCard.tsx` so that a processing website/article card (e.g. a just-added link) shows the same processing badge and tag-shimmer treatment as a processing Instagram card. Preview and detail MUST derive processing state from the same helpers (`getProcessingState`, `isCardProcessing`, `status`) so they cannot disagree.

#### Scenario: A processing website card shimmers like an Instagram card

- **GIVEN** a just-added website card that is still processing with no tags yet,
- **WHEN** it appears in the feed,
- **THEN** it shows the processing stage badge and a tag-shimmer placeholder,
- **AND** behaves the same as a processing Instagram card in the same state.

#### Scenario: Preview badge names the active stage

- **GIVEN** a processing preview card with `metadata.enrichmentStage === 'scraping'`,
- **WHEN** it renders in the feed,
- **THEN** its processing badge reflects the "Fetching content" stage rather than an unlabelled spinner.
