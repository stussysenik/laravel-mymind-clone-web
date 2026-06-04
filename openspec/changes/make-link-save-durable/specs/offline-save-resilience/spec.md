## ADDED Requirements

### Requirement: Saves attempted offline are queued and replayed

The system SHALL register a service worker that queues a save which cannot reach the server and replays it automatically when connectivity is restored, including after the application is closed and reopened.

#### Scenario: Offline save is queued, not lost

- **WHEN** a user submits a save while the device is offline or the request cannot reach the server
- **THEN** the service worker MUST enqueue the save request locally
- **AND** the UI MUST show a distinct "queued, will save when back online" state rather than a hard error

#### Scenario: Replay on reconnect after a cold restart

- **WHEN** connectivity is restored, even after the application has been fully closed and reopened
- **THEN** the service worker MUST replay each queued save to the server

### Requirement: Replayed saves cannot create duplicates

The system SHALL include the deterministic idempotency key with each queued save so that any number of replays converges to a single card.

#### Scenario: A save fired three times yields one card

- **WHEN** a queued save is replayed more than once due to flapping connectivity
- **THEN** the server MUST treat every replay under the same idempotency key as the same save
- **AND** exactly one card MUST exist for it

### Requirement: Background Sync degrades gracefully by platform

The system SHALL use the Background Sync API where available and fall back to a foreground flush of the same queue on platforms that lack it, so no supported platform loses a queued save.

#### Scenario: Platform without Background Sync still flushes

- **WHEN** the platform does not support the Background Sync API
- **THEN** the service worker MUST flush the queued saves when the app next becomes visible or the device comes online
