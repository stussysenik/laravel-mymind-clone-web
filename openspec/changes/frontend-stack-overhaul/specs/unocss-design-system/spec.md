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