## ADDED Requirements

### Requirement: A saved card appears optimistically before the server acknowledges

The system SHALL insert the card into the feed immediately when the user presses Save, in a named in-flight state, without waiting for the create response.

#### Scenario: Card shows instantly on save

- **WHEN** the user submits a link in the add-card flow
- **THEN** a card MUST appear at the top of the feed in a named in-flight state before the create request resolves

#### Scenario: Optimistic card adopts the server identity

- **WHEN** the create request returns the persisted card identity
- **THEN** the optimistic card MUST be reconciled to that identity in place, without producing a second card

### Requirement: The in-flight card advances through named stages driven by the stream

The system SHALL drive the in-flight card's displayed state from the enrichment progress stream, advancing through the canonical named stages, rather than showing a single static "processing" label.

#### Scenario: Stage label advances live

- **GIVEN** an optimistic card on the feed and an open progress stream
- **WHEN** progress events arrive moving the card from `scraping` to `analyzing` to `embedding`
- **THEN** the card's displayed stage MUST advance to match each event as it arrives

#### Scenario: Stage display never regresses

- **WHEN** a duplicate or out-of-order progress event would move the displayed stage backward
- **THEN** the system MUST keep the furthest-advanced stage and MUST NOT regress the display

### Requirement: Optimistic, stream, and poll signals converge to exactly one card

The system SHALL reconcile the optimistic insert, the SSE stream, and the fallback poll through a single idempotent path keyed on the card's idempotency key, so the same save never yields more than one card and never double-applies a transition.

#### Scenario: Whichever signal arrives first wins

- **WHEN** both a stream event and a poll result report the same card's graduation
- **THEN** the system MUST apply the transition once and the other signal MUST be a no-op

#### Scenario: Repeated saves converge

- **WHEN** the same link is saved more than once (including offline replay)
- **THEN** the feed MUST converge to a single card for that link

### Requirement: In-flight, error, and retry states are explicit and calm

The system SHALL present every in-flight card with a named state and SHALL settle a failed enrichment to a calm terminal rendering with a retry affordance, never a bare indefinite "processing" and never an error banner.

#### Scenario: Failed enrichment offers retry without a banner

- **WHEN** a card's enrichment reaches the `failed` terminal state
- **THEN** the card MUST settle to its complete/empty rendering with a retry affordance
- **AND** MUST NOT display an error banner or leave the card labelled "processing" indefinitely

### Requirement: Polling is only a deep fallback and retries until terminal

The system SHALL fall back to polling for completion only when the SSE stream cannot be established, and the fallback SHALL continue until the card reaches a terminal status rather than abandoning a still-processing card.

#### Scenario: Stream available suppresses polling

- **WHEN** the SSE stream is connected
- **THEN** the feed MUST update from stream events and MUST NOT poll for those same cards

#### Scenario: Fallback does not give up on slow enrichment

- **GIVEN** the SSE stream is unavailable and a card is still processing past the previous poll ceiling
- **WHEN** the fallback poll continues
- **THEN** it MUST keep polling until the card reaches a terminal status, so the card is never left visibly stuck
