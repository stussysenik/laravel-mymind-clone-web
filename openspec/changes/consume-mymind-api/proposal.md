# Consume mymind-api

## Why

This Laravel + Inertia app currently owns its own card data: Postgres + pgvector,
Eloquent models, and the full enrichment/search/graph stack live in-repo. The same
card/search/graph logic is now re-implemented across five stacks (Next, Nuxt,
Redwood, Swift, Laravel) — each against its own store, drifting independently.

`mymind-api` (Elysia on Bun + SurrealDB Cloud — `github.com/stussysenik/mymind-api`)
now exists as the single shared backend that owns the corpus and presents one
contract to every language. For this PHP/Laravel app the contract is the OpenAPI
document it serves at `GET /openapi/json`; a generated PHP client consumes it. (The
TS stacks use Eden; that path is not relevant here.)

The win: one source of truth for the corpus, record-level auth enforced by the
database, and the deletion of this repo's parallel data layer. This repo stops
being a database owner and becomes a thin client.

## What Changes

- **NEW** card/search/graph data is fetched from `mymind-api` over HTTP via a
  **generated PHP OpenAPI client** built from its `GET /openapi/json` document —
  not from local Eloquent/Postgres.
- **NEW** auth is native SurrealDB JWT: the app forwards `Authorization: Bearer
  <jwt>` to `mymind-api`; the database (not hand-written PHP filters) scopes data
  to the caller.
- **NEW** all card reads/writes map to the remote surface: `GET/POST /v1/cards`,
  `GET/PATCH/DELETE /v1/cards/:id`, `POST /v1/cards/:id/archive`, `POST
  /v1/cards/:id/restore`, `GET /v1/search?q=`, `GET /v1/graph`.
- **REMOVED (apply stage)** local card storage: the `cards` Postgres tables,
  pgvector, the Eloquent `Card` model + repositories, and the in-repo enrichment
  pipeline are retired. The corpus lives only in `mymind-api`.
- **NEW** `README.md` documents the hard dependency on shared `mymind-api`.

This is a large migration. The proposal keeps that honest: the spec delta below
defines the **contract and behavior** of the new data-access seam; the apply stage
will carry the model/controller/migration churn under the atomic-batching target.

## Impact

- Affected specs: `data-access` (ADDED)
- Hard runtime dependency on `mymind-api` being deployed and reachable; this app no
  longer functions standalone for card data.
- Requires `MYMIND_API_URL` + a way to obtain/forward the SurrealDB JWT (env-driven,
  so local self-host vs. cloud is a connection swap).
- Apply-stage code churn: delete the `cards` migrations/model/repositories and the
  enrichment jobs; replace controllers' data calls with the generated client;
  Inertia pages keep their props shape, fed from the client instead of Eloquent.
- Non-goals: re-implementing enrichment in PHP (it lives in `mymind-api`); the
  frontend styling/state work (owned by `frontend-stack-overhaul`); migrating the
  corpus itself (owned by `mymind-api`'s `extract-shared-data-backend`).
