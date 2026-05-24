## ADDED Requirements

### Requirement: Effect.ts Pipelines
The system SHALL use Effect.ts for all asynchronous server communications and side effects, replacing raw Promises.

#### Scenario: Fetching Data with Retry
- **WHEN** the application attempts to fetch user data and the server returns a 503 error
- **THEN** the Effect pipeline automatically retries the operation according to the configured exponential backoff policy

### Requirement: Typed Error Handling
The system SHALL define strongly-typed error channels in Effect.ts to ensure all failure modes are handled deterministically at compile time.

#### Scenario: Graceful Failure Recovery
- **WHEN** a network request fails permanently after retries
- **THEN** the Effect pipeline catches the specific `NetworkError`, logs it, and yields a fallback value or triggers an error state in the UI machine