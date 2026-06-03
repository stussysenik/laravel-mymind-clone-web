# archive-supabase-and-consolidate-db

Remove all Supabase client code, consolidate database connection to Coolify/Hetzner PostgreSQL only, and archive dead Supabase integration artifacts.

## Status: Proposal

## What We Found

The Supabase project (`quxaamiuzdzpzrccohbu`) died in May 2026 due to egress quota. During the RedwoodJS → Laravel 13 migration, the database was moved to self-hosted PostgreSQL on Hetzner. However, dead Supabase code remained:

- `resources/js/lib/supabase.ts` — dead file, imported by nothing
- `resources/js/lib/semantic.ts` — `VECTOR_BACKEND_VALUES` still lists `'supabase'`
- `packages/decision-tree/src/semantic.ts` — `VectorBackend` type still has `'supabase'`
- `e2e/support/fixtures.ts` — Supabase client setup for tests (unused)
- `mobile/package.json` — `@supabase/supabase-js` dependency
- `.env` / `.env.example` — empty `VITE_SUPABASE_*` env vars

## The Fix

Remove all Supabase client code, clean up types, and verify zero references remain after the purge. The app already connects to PostgreSQL via `DB_HOST`/`DB_PORT`/`DB_DATABASE`/`DB_USERNAME`/`DB_PASSWORD` — this change just cleans up the ghosts.

## Key Files

| File | Action |
|------|--------|
| `resources/js/lib/supabase.ts` | **Delete** |
| `resources/js/lib/semantic.ts` | Edit: remove `'supabase'` from `VECTOR_BACKEND_VALUES` |
| `packages/decision-tree/src/semantic.ts` | Edit: remove `'supabase'` from `VectorBackend` |
| `e2e/support/fixtures.ts` | Edit: remove Supabase client |
| `mobile/package.json` | Edit: remove `@supabase/supabase-js` |
| `.env` | Edit: remove `VITE_SUPABASE_*` |
| `.env.example` | Edit: remove `VITE_SUPABASE_*` |

## Verification

```bash
pnpm typecheck   # must pass
pnpm build       # must succeed
pnpm lint        # must pass
rg -i supabase resources/ packages/ app/ routes/ config/ e2e/  # must be empty
```
