## ADDED Requirements

### Requirement: A per-user SSE endpoint streams enrichment lifecycle events

The system SHALL expose an authenticated `text/event-stream` endpoint that pushes enrichment progress events for the requesting user's cards over a single long-lived HTTP `GET`, without requiring a websocket connection or a separate realtime server process.

#### Scenario: Authenticated user opens the stream

- **WHEN** an authenticated user opens the progress stream endpoint
- **THEN** the system MUST respond with `Content-Type: text/event-stream` and keep the connection open
- **AND** MUST send subsequent enrichment events for that user's cards as they occur

#### Scenario: Unauthenticated request is rejected

- **WHEN** a request to the stream endpoint carries no valid session
- **THEN** the system MUST reject it with an unauthorized response and MUST NOT open a stream

#### Scenario: A user only receives events for their own cards

- **WHEN** a card belonging to another user transitions stage
- **THEN** that event MUST NOT be delivered on the requesting user's stream

### Requirement: A progress event is emitted at every stage transition

The system SHALL emit a progress event each time a card's enrichment stage changes — not only at terminal graduation — so that clients observe `queued → scraping → analyzing → embedding → complete | incomplete | failed` as an ordered sequence.

#### Scenario: Intermediate stages are observable

- **WHEN** a card advances from `scraping` to `analyzing`
- **THEN** the system MUST emit a progress event naming the new stage before the card reaches a terminal status

#### Scenario: Each event carries identity, stage, and status

- **WHEN** the system emits a progress event
- **THEN** the event payload MUST include the card identifier, the current stage, the card status, and a monotonic update timestamp

#### Scenario: Terminal transitions are emitted

- **WHEN** a card settles to `complete`, `incomplete`, or `failed`
- **THEN** the system MUST emit a final progress event naming that terminal status

### Requirement: The stream is resumable after a dropped connection

The system SHALL assign each event a stable id and honor the `Last-Event-ID` request header so that a client reconnecting after a drop receives the transitions it missed rather than silently losing them.

#### Scenario: Reconnect replays missed transitions

- **GIVEN** a client that received events up to a known event id and then lost the connection
- **WHEN** the client reconnects supplying that id via `Last-Event-ID`
- **THEN** the system MUST deliver the card's stage transitions that occurred after that id (or its current authoritative stage), so no terminal state is missed

### Requirement: The stream does not depend on websocket transport limits

The system SHALL deliver progress over ordinary HTTP such that a large request header (e.g. an oversized cookie jar) does not prevent the stream from being established.

#### Scenario: Large cookie header still connects

- **GIVEN** a session whose cookie header is large enough to exceed a websocket server's request-size limit
- **WHEN** the client opens the SSE endpoint
- **THEN** the stream MUST still be established and deliver events
