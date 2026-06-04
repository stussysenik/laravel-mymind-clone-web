## ADDED Requirements

### Requirement: The save endpoint acknowledges fast and durably

The system SHALL persist a newly saved link and enqueue its enrichment as a durable background job, then return success, performing no blocking external network I/O inside the request.

#### Scenario: Save returns before enrichment runs

- **WHEN** a user submits a valid URL to the save endpoint
- **THEN** the system MUST persist a card with status `processing` and enqueue an enrichment job on a durable (non-`sync`) queue
- **AND** the endpoint MUST return a success response without waiting for scraping, screenshotting, classification, or embedding to complete

#### Scenario: No scraping happens in the request

- **WHEN** a save is processed
- **THEN** the source scrape MUST execute inside the enrichment job, not inside the request handler

### Requirement: Enqueued enrichment survives client disconnection

The system SHALL complete enrichment of an acknowledged save even if the client disconnects, backgrounds, or is killed after the acknowledgment.

#### Scenario: Backgrounding after acknowledgment still completes

- **WHEN** a save has been acknowledged and the client then disconnects or is closed
- **THEN** the enrichment job MUST still run to a terminal status because it was committed to the durable queue before the response returned

### Requirement: Saves are idempotent per user and URL

The system SHALL derive a deterministic idempotency key from the user and the normalized URL, enforce it with a unique constraint, and converge repeated saves to a single card.

#### Scenario: Duplicate submit does not create a second card

- **WHEN** the same user saves the same URL more than once (including retries and replays)
- **THEN** the system MUST return the existing card for that idempotency key
- **AND** MUST NOT create a duplicate card row

#### Scenario: Distinct URLs remain distinct

- **WHEN** the same user saves two URLs that normalize to different canonical forms
- **THEN** the system MUST create two separate cards

### Requirement: Enrichment never leaves a card in a non-terminal state

The system SHALL make enrichment jobs idempotent and retryable, and SHALL settle a card that exhausts its retries to a terminal status rather than leaving it permanently `processing`.

#### Scenario: Transient failure is retried with backoff

- **WHEN** an enrichment job fails on a transient error
- **THEN** it MUST be retried up to a bounded number of attempts with increasing backoff

#### Scenario: Permanent failure settles to incomplete

- **WHEN** an enrichment job exhausts its retries
- **THEN** the card's status MUST be settled to `incomplete` and the error recorded in metadata
- **AND** the card MUST NOT remain in status `processing`

#### Scenario: Re-running enrichment on a complete card is safe

- **WHEN** an enrichment job runs against a card that is already `complete`
- **THEN** the job MUST be a safe no-op or idempotent overwrite that does not corrupt the card or duplicate side effects

### Requirement: A reconciler remains as a last-resort safety net

The system SHALL retain a periodic reconciliation sweep that detects and re-drives any card stuck short of a terminal status, as defense in depth behind the durable happy path.

#### Scenario: A stuck card is eventually re-driven

- **WHEN** a card remains in `processing` past the expected enrichment window
- **THEN** the periodic reconciler MUST re-drive it toward a terminal status
