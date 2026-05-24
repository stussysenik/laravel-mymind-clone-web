## ADDED Requirements

### Requirement: Angular Workspace Scaffold
The system SHALL introduce an Angular workspace configuration alongside the existing React workspace.

#### Scenario: Serving Angular Application
- **WHEN** the developer runs the Angular dev server command (`pnpm start:angular`)
- **THEN** the Angular application boots and consumes the shared backend APIs and UI styling tokens

### Requirement: Theme Switcher Architecture
The system SHALL support routing or building multiple target implementations (React / Angular) based on configuration.

#### Scenario: Toggling Implementation
- **WHEN** the `FRONTEND_ENGINE` environment variable is set to `angular` during build
- **THEN** the build output yields the Angular frontend bundle instead of the React one