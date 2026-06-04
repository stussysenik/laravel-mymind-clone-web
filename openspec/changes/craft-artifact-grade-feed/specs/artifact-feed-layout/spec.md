## ADDED Requirements

### Requirement: Images render at intrinsic aspect ratio

The feed SHALL render every artifact image at its intrinsic aspect ratio without forced cropping, so the artifact is preserved as saved (the are.na fidelity standard).

#### Scenario: A portrait image is not cropped to a fixed ratio

- **WHEN** a card with a portrait (taller-than-wide) image is rendered in the feed
- **THEN** the image MUST display at its natural aspect ratio
- **AND** it MUST NOT be cropped to `4:3`, `1:1`, `16:9`, or any other fixed ratio

#### Scenario: Intrinsic dimensions reserve space before load

- **WHEN** a card's intrinsic image dimensions are known (persisted in `metadata.image_dimensions`)
- **THEN** the card MUST reserve the corresponding space via CSS `aspect-ratio` before the image loads
- **AND** the artifact MUST NOT cause a cumulative layout shift when it finishes loading

#### Scenario: Unknown dimensions fall back without breaking layout

- **WHEN** a legacy card has no persisted intrinsic dimensions
- **THEN** the card MUST reserve a neutral placeholder ratio
- **AND** correct to the true ratio on image `load` without discarding the artifact

### Requirement: Feed supports selectable layout modes persisted in user preferences

The feed SHALL support multiple named layout modes selectable by the user and persisted across sessions, so different artifact-grid compositions can be used and compared without a code change or redeploy.

#### Scenario: User selects a layout mode in settings

- **WHEN** a user selects a feed layout mode (`gallery`, `masonry`, or `editorial`) in Settings
- **THEN** the choice MUST be persisted to the user's preferences
- **AND** the feed MUST render in the selected mode on this and subsequent sessions

#### Scenario: Default mode is the gallery composition

- **WHEN** a user has never chosen a layout mode
- **THEN** the feed MUST default to the `gallery` (are.na-style) mode

#### Scenario: Each mode arranges the same cards under one token system

- **WHEN** the active mode changes between `gallery`, `masonry`, and `editorial`
- **THEN** the same set of cards MUST re-arrange according to that mode's grid strategy
- **AND** all modes MUST consume the same shared spacing, type-scale, and hairline-rule tokens

### Requirement: Hierarchy is expressed through space, weight, and hairline rules — not heavy chrome

The feed SHALL express visual hierarchy through spacing, typographic weight, color, and hairline rules rather than per-card boxes, following Refactoring UI and print-typographic discipline.

#### Scenario: Cards carry no heavy borders, shadows, or brand side-stripes

- **WHEN** any card (generic, Twitter, Instagram, YouTube) is rendered in the feed
- **THEN** it MUST NOT display a heavy border, drop shadow, or colored brand side-stripe as its default resting treatment
- **AND** separation between artifacts MUST be carried by the gap rhythm

#### Scenario: Section separation uses a single hairline rule and a label

- **WHEN** the feed separates two regions (for example the artifact wall from the incomplete group)
- **THEN** the separation MUST use a single hairline rule (`--border-subtle`) and a typographic section label
- **AND** MUST NOT wrap either region in a bordered container

#### Scenario: Spacing and type follow constrained scales

- **WHEN** feed layout styles are applied
- **THEN** gaps and paddings MUST come from a defined fluid spacing scale
- **AND** caption/title sizes MUST come from a constrained type scale rather than ad-hoc values

### Requirement: Metadata is progressively disclosed

The feed SHALL keep the artifact dominant at rest and reveal secondary metadata on interaction, so the wall is distance-legible and dense without clutter.

#### Scenario: At rest a card shows artifact plus one caption

- **WHEN** a card is at rest (not hovered or focused)
- **THEN** it MUST show the artifact and a single muted caption line (title · source)
- **AND** MUST NOT show the full tag list, URL row, and action buttons simultaneously

#### Scenario: Hover or focus reveals source, tags, and actions

- **WHEN** a card is hovered or keyboard-focused
- **THEN** it MUST reveal the source host, tags, and archive/delete actions
- **AND** the reveal MUST be operable by keyboard and respect `prefers-reduced-motion`
