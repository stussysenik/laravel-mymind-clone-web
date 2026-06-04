## ADDED Requirements

### Requirement: Incomplete-metadata links are grouped, not hidden

The feed SHALL auto-group cards with unfull metadata into a distinct, labeled holding area rather than removing them from view, so no save is lost and the user can see what still needs attention.

#### Scenario: Incomplete cards appear in a labeled group

- **WHEN** the feed renders and one or more cards have status `processing` or `incomplete`
- **THEN** those cards MUST be collected into a distinct labeled group separated from the artifact wall by a single hairline rule
- **AND** the group MUST render using the active layout mode and shared design tokens

#### Scenario: Complete cards form the primary artifact wall

- **WHEN** the feed renders
- **THEN** cards with status `complete` MUST form the primary artifact wall above the incomplete group

### Requirement: The completeness control toggles grouping visibility, defaulting to visible

The feed SHALL expose a control that shows or hides the incomplete group, defaulting to grouped-and-visible rather than hidden-by-default.

#### Scenario: Default view shows the incomplete group

- **WHEN** a user opens the feed without changing the completeness control
- **THEN** the incomplete group MUST be visible beneath the artifact wall

#### Scenario: Toggling to complete-only hides the group

- **WHEN** the user activates the "Complete only" control
- **THEN** the incomplete group MUST be hidden
- **AND** the artifact wall MUST remain unchanged

### Requirement: Newly added links are placed optimistically and migrate on completion

The feed SHALL place a newly added link optimistically into the correct region immediately, and migrate it to the artifact wall the moment enrichment graduates it to `complete`.

#### Scenario: A new link appears instantly in the incomplete group

- **WHEN** a user adds a link that is not yet `complete`
- **THEN** a card for it MUST appear immediately in the incomplete group without waiting for enrichment

#### Scenario: A graduating card moves from group to wall

- **WHEN** an optimistically-placed card's enrichment completes (status becomes `complete`)
- **THEN** the card MUST migrate from the incomplete group to the artifact wall
- **AND** the user MUST be notified that the artifact is ready
