# Design — consume-mymind-api

## Context

`mymind-api` is the single deployed backend that owns the SurrealDB corpus and
presents the card/search/graph surface over HTTP under `/v1`, all authenticated
with native SurrealDB JWTs. TS stacks bind to it through Eden; non-TS stacks bind
through its OpenAPI document at `GET /openapi/json`. This app is PHP, so OpenAPI is
the only seam available to it.

This change defines how the Laravel app consumes that contract and retires its own
Postgres/Eloquent card layer. It is the per-repo `consume-mymind-api` follow-up that
`extract-shared-data-backend` anticipates.

## Decision 1 — Generate the PHP client from OpenAPI, don't hand-roll HTTP

**Problem.** The app must call seven `/v1` endpoints with consistent
(de)serialization, auth headers, and error mapping. Hand-written `Http::get()` calls
scattered across controllers would re-introduce drift — the exact thing the shared
backend exists to kill.

**Decision.** Treat `GET /openapi/json` as the source of truth and **generate a typed
PHP client** from it (e.g. via an OpenAPI generator), wrapped behind one app-level
`CardBackend` interface. The generated client is a build artifact, regenerated when
the contract changes; the wrapper is the only thing app code depends on.

**Trade-off.** A generated client adds a codegen step and a regeneration discipline.
Accepted: it makes the contract mechanically enforced rather than remembered, and a
single wrapper interface keeps the generator swappable. A thin hand-written client is
the fallback if generator output proves unwieldy — but it must still be driven by the
published OpenAPI document, never by memory of the routes.

## Decision 2 — Forward the caller's JWT; the database scopes data

**Problem.** Data must be scoped per user. Doing that in PHP filters duplicates what
the database already enforces.

**Decision.** The app obtains a SurrealDB JWT for the authenticated user and forwards
it as `Authorization: Bearer <jwt>` on every `mymind-api` call. Scoping is the
database's job via record-level permissions; this app writes **no** ownership filters.
No ambient god credential is ever sent from this app.

**Trade-off.** The app depends on `mymind-api` for identity, so the local auth story
becomes "obtain/refresh a Surreal JWT" rather than "query a local users table." That
token lifecycle is the main new piece of app-side logic and is called out in tasks.

## Decision 3 — Retire local card storage entirely, not dual-write

**Problem.** Keeping Postgres as a cache/mirror alongside the remote is tempting but
re-creates two sources of truth and a sync problem — the original sin.

**Decision.** Delete the `cards` tables, pgvector, the Eloquent `Card` model and
repositories, and the in-repo enrichment pipeline. `mymind-api` is the only store.
Inertia page props keep their existing shape, but are populated from the client's
DTOs instead of Eloquent collections, so the React layer is unaffected.

**Trade-off.** The app cannot serve card data when `mymind-api` is unreachable —
there is no local fallback. This is the deliberate cost of one source of truth;
availability is now `mymind-api`'s responsibility. A read-through cache MAY be added
later as a pure performance layer, never as a second store of record.

## Risks / Trade-offs

- **Big-bang data-layer removal.** Mitigated by isolating all access behind the
  `CardBackend` wrapper first, swapping controllers to it, and only then deleting the
  Eloquent layer — so the cutover is one reviewable seam, not a scattershot rewrite.
- **Network latency + remote failure modes** replace in-process queries. Mitigated by
  centralizing timeout/retry/error mapping in the client wrapper; remote errors map to
  app-level results without leaking backend internals to the UI.
- **Contract drift** between this app and `mymind-api`. Mitigated by regenerating the
  client from the live OpenAPI document and failing the build on an incompatible spec
  rather than discovering drift at runtime.
- **JWT lifecycle** (issuance, expiry, refresh) is new surface. Mitigated by keeping
  it env-driven and behind one auth seam so cloud vs. local self-host differ only by
  `MYMIND_API_URL` and token source.
