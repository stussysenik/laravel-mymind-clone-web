# Spec Delta: data-access

## ADDED Requirements

### Requirement: Card data is sourced from mymind-api over its OpenAPI contract

The system SHALL fetch and mutate all card, search, and graph data by calling the
shared `mymind-api` service over HTTP, using a client derived from that service's
OpenAPI document at `GET /openapi/json`, rather than from any local database.

#### Scenario: Reads go to the remote backend

- **WHEN** the app needs to render a user's cards
- **THEN** it MUST request the data from `mymind-api`'s `/v1` surface via the
  OpenAPI-derived client
- **AND** it MUST NOT read card data from a local Postgres/Eloquent store

#### Scenario: Client is built from the published contract

- **WHEN** the PHP client used to call `mymind-api` is built or regenerated
- **THEN** it MUST be derived from `mymind-api`'s `GET /openapi/json` document, not
  from hand-remembered route shapes

### Requirement: Every backend request carries the caller's SurrealDB JWT

The system SHALL authenticate to `mymind-api` with the caller's native SurrealDB JWT,
sent as an `Authorization: Bearer <jwt>` header, and SHALL NOT apply its own
per-user ownership filtering.

#### Scenario: Authenticated request forwards the token

- **WHEN** an authenticated user triggers any `mymind-api` call
- **THEN** the request MUST include `Authorization: Bearer <jwt>` for that user
- **AND** data scoping MUST be left to the backend's record-level permissions

#### Scenario: Missing or invalid token is rejected upstream

- **WHEN** a request reaches `mymind-api` without a valid JWT
- **THEN** the app MUST treat the backend's auth rejection as the authoritative
  failure and MUST NOT fall back to a local data source

### Requirement: Full card lifecycle maps to the remote surface

The system SHALL implement listing, fetching, creating, updating, deleting,
archiving, and restoring cards by calling the corresponding `mymind-api` endpoints.

#### Scenario: List and fetch

- **WHEN** the app lists cards or fetches one by id
- **THEN** it MUST call `GET /v1/cards` and `GET /v1/cards/:id` respectively and
  render from the returned payload

#### Scenario: Create and update

- **WHEN** the app creates or updates a card
- **THEN** it MUST call `POST /v1/cards` or `PATCH /v1/cards/:id` and reflect the
  returned card

#### Scenario: Delete, archive, and restore

- **WHEN** the app deletes, archives, or restores a card
- **THEN** it MUST call `DELETE /v1/cards/:id`, `POST /v1/cards/:id/archive`, or
  `POST /v1/cards/:id/restore` respectively

### Requirement: Search and graph are served by the remote backend

The system SHALL implement card search and the knowledge graph by calling
`mymind-api`'s search and graph endpoints.

#### Scenario: Search query

- **WHEN** a user searches their cards
- **THEN** the app MUST call `GET /v1/search?q=` and render the returned matches

#### Scenario: Graph view

- **WHEN** a user opens the knowledge graph
- **THEN** the app MUST call `GET /v1/graph` and render the returned nodes and edges

### Requirement: Local card storage is retired

The system SHALL NOT retain a local store of record for card data; the in-repo
Postgres/pgvector tables, Eloquent card model and repositories, and the local
enrichment pipeline are removed in favor of `mymind-api`.

#### Scenario: No local store of record

- **WHEN** the app is deployed after this change
- **THEN** there MUST be no local `cards` table or Eloquent card model serving as a
  source of truth
- **AND** card persistence MUST occur only in `mymind-api`

#### Scenario: No silent local fallback

- **WHEN** `mymind-api` is unreachable
- **THEN** the app MUST surface the unavailability rather than serve stale data from a
  local store, because no local store of record exists
