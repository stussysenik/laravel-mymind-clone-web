# Spec: Archive Supabase Integration & Consolidate Database Connection

## Objective

Remove all Supabase client-side code, dead vector backend references, and E2E test fixtures that reference Supabase. Ensure the app connects exclusively to the Coolify/Hetzner PostgreSQL instance with no code paths that could accidentally pull from the wrong database.

## Background (from git history)

1. **Original (RedwoodJS):** BYOA used Supabase as its PostgreSQL provider + Supabase Auth
2. **Supabase died (May 2026):** Project `quxaamiuzdzpzrccohbu` hit the free tier 2GB/month egress quota. Auth returns `402 Payment Required`. See commit `b815244` ("resolve supabase egress quota overrun").
3. **Hetzner migration:** Self-hosted PostgreSQL on Hetzner VPS (cpx22, Nuremberg) at `byoa.stussysenik.com` via Caddy/Traefik. See commit `44a173d`.
4. **Laravel migration:** Full rewrite from RedwoodJS to Laravel 13 + Inertia. Auth is now Laravel Breeze (bcrypt). Database is direct PostgreSQL via `DB_HOST`/`DB_PORT`/`DB_DATABASE`/`DB_USERNAME`/`DB_PASSWORD` env vars. See commit `6ee75db` ("remove Redwood artifacts").

### Current State: Dead Supabase Code

After the Laravel migration, Supabase code was never fully purged. These files exist but are either dead code or vestigial references:

| File | Status | Issue |
|------|--------|-------|
| `resources/js/lib/supabase.ts` | **Dead** — never imported by any file | Creates Supabase JS client from `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` |
| `resources/js/lib/semantic.ts:330` | **Vestigial** | `VECTOR_BACKEND_VALUES = ['supabase', 'pinecone']` — both are dead |
| `packages/decision-tree/src/semantic.ts:25` | **Vestigial** | `VectorBackend = 'supabase' \| 'pinecone'` type |
| `e2e/support/fixtures.ts` | **Dead** | Creates Supabase client with service role key for test data seeding (no longer used) |
| `mobile/package.json` | **Vestigial** | Has `@supabase/supabase-js` dependency |
| `.env` / `.env.example` | **Vestigial** | Empty `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` entries |
| `.turbo/cache/` | **Stale build cache** | Old compiled Supabase code from Redwood era |

## Assumptions

1. Laravel Breeze is the sole auth provider — no Supabase Auth fallback
2. The production database lives on Coolify/Hetzner PostgreSQL, connected via `DB_HOST`/`DB_PORT`/`DB_DATABASE`/`DB_USERNAME`/`DB_PASSWORD`
3. `pgvector` on the local PostgreSQL is the vector store (Pinecone was already dropped during the Laravel migration)
4. The `mobile/` directory is out of sync and will be addressed in a separate change — only remove the Supabase dependency for now
5. E2E tests need to be updated to use Laravel seeding instead of Supabase

## Scope

### What gets removed

1. **`resources/js/lib/supabase.ts`** — Delete entire file (dead code, no imports reference it)
2. **`@supabase/supabase-js` from `mobile/package.json`** — Remove dead dependency
3. **`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from `.env`** — Remove empty env vars
4. **`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from `.env.example`** — Remove empty env var entries
5. **`'supabase'` from `VECTOR_BACKEND_VALUES`** in `resources/js/lib/semantic.ts:330` — Remove `'supabase'` leaving only `['pinecone']` (Pinecone is shipped but unused; removing it would be a separate change)
6. **`'supabase'` from `VectorBackend` type** in `packages/decision-tree/src/semantic.ts:25` — Remove `'supabase'` from the union
7. **Supabase references from `e2e/support/fixtures.ts`** — Remove Supabase client creation and imports
8. **Stale Turbo cache** — Clear `.turbo/cache/` directory
9. **Old Redwood `api/dist/` directory** if it still exists (compiled Supabase code)

### What gets archived (marked as legacy, not deleted)

- Commit hash `b815244` and `44a173d` remain in git history
- The Supabase project URL and keys are already stored in old commits — no need to duplicate in archive
- The `openspec/changes/migrate-to-laravel-inertia/` spec already documents the Supabase → Laravel auth migration story

### What gets verified

- `npm run typecheck` passes after type removals
- `npm run build` (Vite) succeeds without Supabase dependency
- `npm run lint` passes
- No `supabase` import exists anywhere in `resources/`, `packages/`, or `e2e/`
- `.env` has no Supabase-related entries
- App can connect to PostgreSQL via `DB_HOST`/`DB_PORT`/`DB_DATABASE`/`DB_USERNAME`/`DB_PASSWORD`

### Non-goals

- Removing Pinecone references (shipped but wired; separate change)
- Removing all Redwood artifacts (largely done in `6ee75db`)
- Fixing the `mobile/` Expo project (separate change)
- Database schema changes
- Coolify configuration changes

## Tasks

### T1: Remove dead Supabase client file
- [ ] Delete `resources/js/lib/supabase.ts`
- [ ] Verify no other file imports from it: `rg "from.*lib/supabase|from.*supabase\.ts" resources/`

### T2: Clean up semantic types
- [ ] Remove `'supabase'` from `VECTOR_BACKEND_VALUES` in `resources/js/lib/semantic.ts:330`
- [ ] Remove `'supabase'` from `VectorBackend = 'supabase' | 'pinecone'` in `packages/decision-tree/src/semantic.ts:25`
- [ ] Rebuild packages: `cd packages/decision-tree && pnpm build`

### T3: Remove Supabase from E2E fixtures
- [ ] Remove Supabase client import and creation from `e2e/support/fixtures.ts`
- [ ] Remove `@supabase/supabase-js` import
- [ ] If fixtures.ts is now empty, delete it

### T4: Remove Supabase env vars from config files
- [ ] Remove `VITE_SUPABASE_URL=` from `.env`
- [ ] Remove `VITE_SUPABASE_ANON_KEY=` from `.env`
- [ ] Remove `VITE_SUPABASE_URL=` from `.env.example`
- [ ] Remove `VITE_SUPABASE_ANON_KEY=` from `.env.example`
- [ ] Remove the Supabase section comments from `.env` and `.env.example`

### T5: Remove Supabase dependency from mobile
- [ ] Remove `"@supabase/supabase-js"` from `mobile/package.json` dependencies
- [ ] If updating lockfile: `cd mobile && pnpm install`

### T6: Clean up stale build cache
- [ ] Delete `.turbo/cache/` directory (it's gitignored but clean it locally)
- [ ] Verify no `api/dist/` directory exists (Redwood compiled output)

### T7: Verify build and typecheck
- [ ] Run `pnpm typecheck` — must pass with zero errors
- [ ] Run `pnpm build` — must succeed
- [ ] Run `pnpm lint` — must pass

### T8: Verify zero Supabase references remain
- [ ] Run `rg -i supabase --type ts --type tsx --type php resources/ packages/ app/ routes/ config/ e2e/` — must return zero results
- [ ] Run `rg VITE_SUPABASE` — must return zero results

## Success Criteria

- [ ] `supabase.ts` file deleted
- [ ] `VECTOR_BACKEND_VALUES` no longer includes `'supabase'`
- [ ] `VectorBackend` type no longer includes `'supabase'`
- [ ] No Supabase imports exist in `resources/`, `packages/`, `e2e/`, `mobile/` (except lockfiles)
- [ ] No `VITE_SUPABASE_*` env vars in `.env` or `.env.example`
- [ ] TypeScript compilation passes (`pnpm typecheck`)
- [ ] Vite build succeeds (`pnpm build`)
- [ ] Linting passes (`pnpm lint`)
- [ ] App database config uses only `DB_HOST`/`DB_PORT`/`DB_DATABASE`/`DB_USERNAME`/`DB_PASSWORD` (already true, verified)

## Boundaries

- **Always:** Run typecheck + build + lint after every change
- **Ask first:** Changing `packages/decision-tree/` types (impacts type contracts), touching `mobile/` beyond removing Supabase dep, modifying `.env` (contains real secrets)
- **Never:** Change Coolify configuration, modify database schema, touch production env vars on the Hetzner server
