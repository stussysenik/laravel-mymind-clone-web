## ADDED Requirements

### Requirement: Tachyons Preset Integration
The system SHALL use UnoCSS configured with the Tachyons preset to provide a utility-first styling foundation.

#### Scenario: Utility Class Application
- **WHEN** a component uses a Tachyons class like `pa3 br2 bg-white`
- **THEN** the UnoCSS engine generates the corresponding CSS at build time

### Requirement: CVA Component Styling
The system SHALL use Class Variance Authority (CVA) to define component variants and compound variants mapped to UnoCSS classes.

#### Scenario: Component Variant Rendering
- **WHEN** a component is rendered with an `intent="primary"` prop
- **THEN** the CVA utility applies the mapped UnoCSS classes to the element

### Requirement: 12pt Baseline Rhythm Grid
The system SHALL enforce an invisible 12px baseline rhythm grid as the foundation of vertical spacing: every vertical margin, padding, gap, and line-height SHALL resolve to a multiple of 12px, sourced from named spacing tokens (`12 · 24 · 36 · 48 · 60`). The snap is **strict**: there is no sub-grid escape hatch and no tolerance — any vertical value that is not an exact 12px multiple is a violation, not a rounding target. This is a consistency discipline, not a visual element — no baseline overlay is shown to end users. It governs vertical rhythm only; horizontal layout and type *size* are out of scope.

#### Scenario: Vertical spacing snaps strictly to the grid
- **WHEN** a component sets a vertical margin, padding, or gap
- **THEN** the value MUST be an exact `12px` multiple drawn from the spacing tokens (`12/24/36/48/60`), not an ad-hoc pixel value
- **AND** there MUST be no permitted off-grid value (no 4px/8px sub-unit, no `1.5×` fractional step)

#### Scenario: Off-grid vertical values fail the check
- **WHEN** a vertical margin, padding, gap, or line-height that is not an exact 12px multiple is introduced
- **THEN** an automated check (lint rule or token-only constraint) MUST flag it as a violation rather than silently rendering it

#### Scenario: Text sits on the baseline
- **WHEN** a text element is styled
- **THEN** its line-height MUST be a multiple of `12px` (e.g. body `16/24`, caption `12/12`) so successive lines fall on the baseline grid

#### Scenario: Fluid type size preserves vertical rhythm
- **WHEN** a fluid (clamp-based) type *size* is used
- **THEN** its computed line-height MUST still resolve to a `12px` multiple, so vertical rhythm holds as the font scales
- **AND** the fluid spacing scale defined by `craft-artifact-grade-feed` MUST apply to type size only, never to vertical rhythm spacing, which the 12pt grid owns

#### Scenario: The grid is invisible in production
- **WHEN** the app renders for an end user
- **THEN** no baseline-grid overlay MUST be displayed
- **AND** a baseline overlay MAY be available behind a dev-only toggle for auditing