## ADDED Requirements

### Requirement: The load-more control is styled in the app's design vocabulary

The feed's load-more control SHALL be styled using the application's active utility/design-token vocabulary (Tailwind / CSS variables) and SHALL NOT rely on utility classes that the build does not generate. It MUST render as an intentional, consistently-styled control matching the app's other primary affordances (shape, border, hover, disabled state).

#### Scenario: Load-more renders fully styled

- **WHEN** the load-more control is shown
- **THEN** it MUST render with the app's intended padding, rounded shape, border, hover, and disabled treatment
- **AND** MUST NOT depend on undefined utility classes that leave it unstyled

### Requirement: Pagination is discoverable and reflects remaining items

The feed SHALL present a clear pagination affordance whenever more cards exist beyond the current page, communicate how many remain (or that the end has been reached), and reflect its loading state.

#### Scenario: More cards available

- **GIVEN** a user whose card count exceeds one page
- **WHEN** the feed renders the first page
- **THEN** a load-more affordance MUST be shown indicating that more cards remain

#### Scenario: Loading state while fetching the next page

- **WHEN** the user triggers load-more and the next page is being fetched
- **THEN** the control MUST reflect a loading state and MUST NOT issue a duplicate concurrent fetch

#### Scenario: End of feed

- **WHEN** there are no more cards beyond what is displayed
- **THEN** the load-more affordance MUST NOT be shown (or MUST present a clear end-of-feed state)
