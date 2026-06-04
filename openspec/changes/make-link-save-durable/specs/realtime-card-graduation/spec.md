## ADDED Requirements

### Requirement: Card graduation is broadcast in real time

The system SHALL broadcast an event on a per-user private channel when a card graduates from `processing` to a terminal status, so subscribed clients update without polling.

#### Scenario: Completion is pushed to the feed

- **WHEN** a card's status transitions from `processing` to `complete`
- **THEN** the system MUST broadcast a graduation event carrying the card's identity and new status on the owning user's private channel

#### Scenario: Settling to incomplete is also broadcast

- **WHEN** a card's status transitions from `processing` to `incomplete`
- **THEN** the system MUST broadcast a graduation event so the client can reflect the terminal state

### Requirement: The feed migrates a card on receiving its graduation

The system SHALL have the feed subscribe to graduation events and move a card from the incomplete group to the artifact wall when it graduates to `complete`.

#### Scenario: Group-to-wall migration on push

- **WHEN** the feed receives a graduation event marking a visible card `complete`
- **THEN** the card MUST migrate from the incomplete group to the artifact wall without a full reload

### Requirement: Polling remains only as a degraded fallback

The system SHALL fall back to polling for completion only when the real-time channel is unavailable, and SHALL NOT rely on polling as the primary completion signal.

#### Scenario: Live channel available uses push only

- **WHEN** the real-time channel is connected
- **THEN** the feed MUST update from broadcast events and MUST NOT poll for those same completions

#### Scenario: Channel unavailable falls back to polling

- **WHEN** the real-time channel cannot be established
- **THEN** the feed MUST fall back to polling so completion is still eventually reflected
