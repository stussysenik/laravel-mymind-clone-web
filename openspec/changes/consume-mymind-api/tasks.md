# Tasks — consume-mymind-api

Legend: `[ ]` not started · `[x]` done + verified

## 1. Contract + client
- [ ] 1.1 Fetch `mymind-api`'s `GET /openapi/json`; pin it as the committed contract source
- [ ] 1.2 Generate a typed PHP client from the OpenAPI document (build artifact, regenerable)
- [ ] 1.3 Define one app-level `CardBackend` wrapper interface over the generated client
- [ ] 1.4 Centralize base URL (`MYMIND_API_URL`), timeouts, retry, and error mapping in the wrapper

## 2. Auth seam
- [ ] 2.1 Obtain a SurrealDB JWT for the authenticated user; store/refresh it server-side
- [ ] 2.2 Forward `Authorization: Bearer <jwt>` on every `mymind-api` request
- [ ] 2.3 Assert no ownership filtering or god credential is added app-side (database scopes)

## 3. Swap data access to the remote surface
- [ ] 3.1 cards: list / get / create / patch / delete → `GET/POST /v1/cards`, `GET/PATCH/DELETE /v1/cards/:id`
- [ ] 3.2 archive / restore → `POST /v1/cards/:id/archive`, `POST /v1/cards/:id/restore`
- [ ] 3.3 search → `GET /v1/search?q=`
- [ ] 3.4 graph → `GET /v1/graph`
- [ ] 3.5 Map client DTOs to existing Inertia page props (React layer unchanged)

## 4. Retire local card storage
- [ ] 4.1 Remove controllers'/actions' Eloquent + Postgres card calls (all behind the wrapper now)
- [ ] 4.2 Delete the `cards` migrations, pgvector usage, `Card` model, and repositories
- [ ] 4.3 Remove the in-repo enrichment pipeline (owned by `mymind-api` now)

## 5. Verify + document
- [ ] 5.1 Smoke against a running `mymind-api`: list → create → search → graph → archive → restore
- [ ] 5.2 Confirm the app surfaces no card data when `mymind-api` is unreachable (no stale local store)
- [ ] 5.3 `README.md` "Data backend" section points to shared `mymind-api` + its OpenAPI contract
