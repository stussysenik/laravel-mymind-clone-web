# Execution Tasks (TDD checklist)

Phase-by-phase, ordered. Check off as you go. Each task has a definition-of-done; a phase isn't done until **all** of its tasks pass.

> **Before starting any task**: read `README.md` and `spec.md`.
> **Mandatory pre-flight**: run the "Ground truth" commands from `spec.md`. If any count disagrees, stop and re-investigate.

## Phase 0 — swap-postgres-to-timescale-ha

- [ ] **0.1** Take pre-migration `pg_dump` of `byoa` DB, store on Hetzner at `/root/byoa_pre_timescale_<ts>.sql.gz`.
- [ ] **0.2** Update Coolify service to use `timescale/timescaledb-ha:pg16`.
- [ ] **0.3** Recreate container; restore dump; verify `pg_dumpall` checksum matches.
- [ ] **0.4** Write `tests/Feature/Database/ExtensionsTest.php` (red) → add migration `2026_06_03_000000_enable_extensions.php` (green).
- [ ] **0.5** Verify both extensions: `SELECT extname FROM pg_extension WHERE extname IN ('vector','timescaledb')` → 2 rows.
- [ ] **0.6** Verify prod `byoa.stussysenik.com` returns 200; chrome-devtools snapshot login page identical to baseline.
- [ ] **0.7** Update README stack table; create `docs/adr/0002-postgres-with-pgvector-and-timescaledb.md`.

**Done when**: extensions present, `cards` count = 60, all tests green, prod up.

## Phase 0.5 — decouple-frontend-from-backend

- [ ] **0.5.1** Create monorepo dirs: `/apps/api/`, `/apps/web/`, `/apps/mobile/` (move existing), `/packages/contract/`, `/packages/ui/`.
- [ ] **0.5.2** Update root `package.json` to pnpm workspace; `turbo.json` for cross-app pipelines.
- [ ] **0.5.3** Install `spatie/laravel-data` + TypeScript transformer.
- [ ] **0.5.4** Define `App\Data\CardData`, `SpaceData`, `UserData`.
- [ ] **0.5.5** Generate `/packages/contract/src/*.ts` via `php artisan typescript:transform`; wire into CI.
- [ ] **0.5.6** Define `/api/*` routes for cards/spaces/auth/search; write `tests/Feature/Api/*EndpointsTest.php` (red).
- [ ] **0.5.7** Implement controllers; ensure JSON responses match `CardData` shape via `expectsJsonStructure`.
- [ ] **0.5.8** Configure Sanctum SPA auth (cookie) + token auth (mobile).
- [ ] **0.5.9** Configure CORS: `localhost:5173`, `byoa.stussysenik.com`.
- [ ] **0.5.10** Scaffold Vite SPA in `/apps/web/`; React Router 7 SPA mode; install TanStack Query.
- [ ] **0.5.11** Port `/feed` page to consume `/api/cards` via TanStack Query.
- [ ] **0.5.12** Remove `@inertiajs/*` dependencies; delete Inertia controllers/middleware.
- [ ] **0.5.13** Write `.ast-grep/no-inertia-imports.yml`; ensure clean scan.
- [ ] **0.5.14** Add bundle size check to CI (vite-bundle-visualizer); enforce <150 KB.
- [ ] **0.5.15** Coolify: split into `byoa-api` + `byoa-web` services.
- [ ] **0.5.16** Chrome-devtools MCP verification (per spec § Phase 0.5).
- [ ] **0.5.17** Create ADR-003 (decoupled SPA) and ADR-004 (Zod from spatie/laravel-data).

**Done when**: SPA loads at `localhost:5173`, hits `/api/cards`, no CORS errors, bundle ≤ 150 KB, no Inertia imports.

## Phase 1 — single-source-of-truth

- [ ] **1.1** `rm byoa_development`.
- [ ] **1.2** Edit `.env.example`: strip `VITE_SUPABASE_*` and all `DB_FEATURE_*` flags.
- [ ] **1.3** Edit `config/database.php`: remove sqlite/mysql/sqlsrv connection arrays.
- [ ] **1.4** Write `tests/Feature/Console/VerifyDatabaseTest.php` and `tests/Unit/Config/DatabaseConfigTest.php` (red).
- [ ] **1.5** Create `app/Console/Commands/VerifyDatabase.php` (green).
- [ ] **1.6** Add `db:verify` to dev startup script (composer/pnpm `dev`).
- [ ] **1.7** Write `.ast-grep/single-db-driver.yml`; fixture test triggers; real tree clean.
- [ ] **1.8** Create ADR-001 (monolith).

**Done when**: `db:verify` exits 0, ast-grep clean, supabase strings gone from envs.

## Phase 2 — enforce-card-invariant

> **AMENDED 2026-06-04 — see `PROGRESS.md`.** The hard DB CHECK invariant below was
> **replaced** by a `cards.status` completeness model (incomplete | processing | complete):
> cards are never rejected or silently archived, the feed shows only `complete` by default,
> a UI toggle reveals incomplete ones, and a background sweep auto-completes them. The tasks
> below are superseded by that work (shipped, 82 tests green). Kept for historical context.

- [ ] **2.1** Pre-flight: `SELECT id FROM cards WHERE NOT (<predicate>)` on Hetzner. If any rows fail, fix data before continuing.
- [ ] **2.2** Write `tests/Feature/Database/CardCheckConstraintTest.php` and `tests/Feature/Models/CardInvariantTest.php` (red).
- [ ] **2.3** Write migration `2026_06_03_000002_add_card_invariant_constraints.php` with pre-flight `up()`.
- [ ] **2.4** Add `static::saving()` hook to `app/Models/Card.php`; throw `App\Exceptions\InvariantViolation`.
- [ ] **2.5** Write `apps/web/src/__tests__/exhaustive-card-handler.test.ts` (red); update TS types to discriminated union; create `assertNever` helper.
- [ ] **2.6** Write `.ast-grep/no-direct-card-create.yml`; fixture triggers; real tree clean.
- [ ] **2.7** Audit existing `Card::*` and `DB::table('cards')` call sites; route through `SaveCardAction::handle()`.
- [ ] **2.8** Create ADR-005 (three-layer invariant) and ADR-006 (SaveCardAction sole write path).

**Done when**: all invariant tests green, ast-grep clean, all 60 existing cards pass CHECK, rollback works.

## Phase 3 — repair-seeder-schema-parity

- [ ] **3.1** Diff seeder writes vs `\d spaces`; identify all missing columns.
- [ ] **3.2** Write migration `2026_06_03_000001_add_description_to_spaces.php` adding `description` + any others found.
- [ ] **3.3** Write `tests/Feature/DatabaseSeederTest.php` (red): runs seed; asserts no exception; counts match; idempotent on re-run.
- [ ] **3.4** Reconcile uncommitted hunks: `DatabaseSeeder.php`, `EnrichmentService.php`, `PlatformService.php`, `SaveCardAction.php`.
- [ ] **3.5** Route all seeder card writes through `SaveCardAction::handle()`.
- [ ] **3.6** Verify `git status` clean for backend files.
- [ ] **3.7** Chrome-devtools snapshot `/feed` shows seeded cards.

**Done when**: `migrate:fresh --seed` exits 0, idempotent, every card passes invariant.

## Phase 3.5 — restore-feed-views

- [ ] **3.5.1** Reconcile uncommitted `Feed/Index.tsx` (+225); extract `FeedViewToggle` into `/packages/ui/components/`.
- [ ] **3.5.2** Build `<TableView />` with thumbnail column + sortable headers + keyboard nav.
- [ ] **3.5.3** Persist view choice in localStorage; URL-sync `?view=`.
- [ ] **3.5.4** Write `apps/web/src/__tests__/FeedViewToggle.test.tsx` and `e2e/feed-views.spec.ts` (red); make green.
- [ ] **3.5.5** Chrome-devtools verification: toggle through grid/list/table, screenshot each, verify thumbnails in table.

**Done when**: three view modes work, persist, keyboard nav functional.

## Phase 4 — import-3111-cards-from-supabase

- [ ] **4.1** Add Supabase env vars to `.env` (publishable keys provided in chat).
- [ ] **4.2** Create migration `create_import_progress_table.php`.
- [ ] **4.3** Write `tests/Feature/Console/ImportFromSupabaseTest.php` with mocked REST responses (red).
- [ ] **4.4** Implement `app/Console/Commands/ImportFromSupabase.php`.
- [ ] **4.5** Implement `fromSupabaseRow(row): CardData` mapper.
- [ ] **4.6** Implement storage-fallback: cross-reference `storage.objects` for Instagram images when Supabase row lacks `image_url`.
- [ ] **4.7** Dry-run gate: `--dry-run --limit=10`; spot-check 10 rows.
- [ ] **4.8** Full import: `php artisan cards:import-from-supabase`.
- [ ] **4.9** Verify: `DB::table('cards')->count()` ≈ 3,171.
- [ ] **4.10** Chrome-devtools: feed shows real Instagram + article + note cards, no broken images.

**Done when**: ≥ 95% of imported cards have non-null image source, zero invariant violations, paginated feed loads ~3K cards across pages.

## Phase 5 — restore-detail-modal

- [ ] **5.1** Write `e2e/card-detail-modal.spec.ts` covering open, title, carousel, Esc-close, focus return (red).
- [ ] **5.2** Write `apps/web/src/__tests__/CardDetailModal.test.tsx` for props-render (red).
- [ ] **5.3** Reconcile uncommitted `CardDetailModal.tsx` (+292) to pass tests.
- [ ] **5.4** Wire click handler from Card / Feed / ListView / TableView.
- [ ] **5.5** Integrate existing `ImageLightbox.tsx`.
- [ ] **5.6** Restore re-analyze button polling (commit `0cf3155`).
- [ ] **5.7** A11y audit: focus trap, ARIA roles, `aria-modal`.
- [ ] **5.8** Chrome-devtools: click first card, snapshot modal, press Esc, verify return-focus, zero console errors.

**Done when**: modal opens on every card type, carousel works, a11y clean.

## Phase 6 — fix-search-debounce-and-views

- [ ] **6.1** Write Vitest for `useDebouncedValue` (red).
- [ ] **6.2** Implement `useDebouncedValue` hook.
- [ ] **6.3** Write Vitest for `searchMachine` (red).
- [ ] **6.4** Implement XState `searchMachine`.
- [ ] **6.5** Implement `useAbortableQuery` wrapper.
- [ ] **6.6** Refactor search input on `/feed` to compose all three.
- [ ] **6.7** Write Playwright test: fast typing → ≤ 2 requests.
- [ ] **6.8** Wire view-toggle into search results.

**Done when**: per-keystroke render < 1 ms (Profiler), ≤ 2 network calls per typing burst, zero update-depth warnings.

## Phase 7 — surrealdb-shadow-deploy (optional, parallel)

- [ ] **7.1** Add SurrealDB service to Coolify (`surrealdb/surrealdb:latest`).
- [ ] **7.2** Write `tests/Feature/Services/SurrealClientTest.php` (red).
- [ ] **7.3** Implement `app/Services/SurrealClient.php`.
- [ ] **7.4** Add shadow-write queued job; invoke from `SaveCardAction` post-Postgres-commit.
- [ ] **7.5** Implement live query → SSE/WS endpoint.
- [ ] **7.6** Frontend: subscribe to feed updates without polling.
- [ ] **7.7** Chrome-devtools two-tab test: save in A, verify appearance in B.
- [ ] **7.8** Create ADR-007 (SurrealDB shadow).

**Done when**: shadow writes match ≥ 99%, live updates work two-tab.

## Phase 8 — dry-schema-stack-consolidation (split into 8a–8e sub-PRs)

### 8a — Schema & validation
- [ ] **8a.1** Audit all `z.any()` / `as any` / `@ts-ignore` occurrences; replace with proper schemas.
- [ ] **8a.2** Enable TS strict + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes`.
- [ ] **8a.3** Brand all ID types; raw-string ID anywhere = type error.
- [ ] **8a.4** Verify `pnpm typecheck` green across all workspaces.

### 8b — Effect.ts
- [ ] **8b.1** Install `effect`.
- [ ] **8b.2** Wrap HTTP client as `Effect<R, HttpError, Response>`.
- [ ] **8b.3** Wrap enrichment pipeline with typed errors.
- [ ] **8b.4** Wrap file uploads (chunked, retry, abort).
- [ ] **8b.5** Document boundary rule in ADR-008.

### 8c — Design system
- [ ] **8c.1** Move all Radix-derived components into `/packages/ui/components/`.
- [ ] **8c.2** Define CVA variants in `/packages/ui/variants/`.
- [ ] **8c.3** Write `.ast-grep/no-direct-radix-import.yml`; fixture triggers; real tree clean.
- [ ] **8c.4** Write `.ast-grep/enforce-cva.yml`; fixture triggers; real tree clean.
- [ ] **8c.5** Create ADR-010 (Radix wrapped).

### 8d — State management & perf
- [ ] **8d.1** Move Zustand stores to `/apps/web/src/stores/`.
- [ ] **8d.2** Move Jotai atoms to `/apps/web/src/atoms/`.
- [ ] **8d.3** Document the principled split in ADR-009.
- [ ] **8d.4** Implement 3 XState machines: `cardLifecycle`, `searchInput`, `graphView`.
- [ ] **8d.5** Install `babel-plugin-react-compiler`; verify with healthcheck.
- [ ] **8d.6** Install TanStack Query; replace raw `fetch` in components.
- [ ] **8d.7** Switch styling to UnoCSS + Tachyons preset; enforce mobile-first via `.ast-grep/tachyons-mobile-first.yml`.
- [ ] **8d.8** Create ADR-012 (React Compiler + TanStack Query).

### 8e — Embedder consolidation
- [ ] **8e.1** Define `EmbedderInterface`.
- [ ] **8e.2** Implement `GeminiEmbedder` against pinned `gemini-embedding-001`.
- [ ] **8e.3** Delete NVIDIA + Zhipu paths from `EnrichmentService`.
- [ ] **8e.4** Write `.ast-grep/no-direct-embedder.yml`; verify clean.
- [ ] **8e.5** Create ADR-011 (Gemini-only).

### 8 — Acceptance
- [ ] All sub-PR test suites green.
- [ ] Lighthouse Perf ≥ 95 desktop / ≥ 85 mobile.
- [ ] Bundle ≤ 100 KB initial JS for `/feed`.
- [ ] All ast-grep rules clean.

## Phase 9 — ml-sophistication-and-portfolio-docs

### 9a — ML
- [ ] **9a.1** Migration: add `cards.embedding_version`.
- [ ] **9a.2** Command `cards:reembed --version=X`; tested.
- [ ] **9a.3** Restore critic-gated enrichment (commit `7064d47`).
- [ ] **9a.4** Surface `title_confidence < 0.7` as UI badge.
- [ ] **9a.5** Implement RAG with reranking.
- [ ] **9a.6** Eval pipeline: fixture set + `php artisan enrichment:eval` + CI gate.

### 9b — Docs
- [ ] **9b.1** Rewrite root `README.md`: hero, demo link, stack table, architecture mermaid, principles, reviewer notes, quickstart.
- [ ] **9b.2** Write `ARCHITECTURE.md`: system diagram, data flow, enrichment pipeline.
- [ ] **9b.3** Write all 12 ADRs (`docs/adr/0001`–`0013`) with Status/Context/Decision/Consequences.
- [ ] **9b.4** Record 90-second Loom; link in README.
- [ ] **9b.5** Final chrome-devtools sweep: confidence badges visible, RAG reranking returns relevant results.

**Done when**: README is portfolio-grade, all ADRs present, eval pipeline in CI.

## Phase 10 — DEFERRED

Moved to `openspec/changes/self-host-observability-glitchtip-plausible/` (to be created post-Phase 9).

## Phase 11 — ship-pwa-and-expo-native-share

### 11a — PWA
- [ ] **11a.1** Install `vite-plugin-pwa`; configure manifest + icons.
- [ ] **11a.2** Implement service worker (cache strategies per spec).
- [ ] **11a.3** Register `share_target`; handle shared URL → AddCard flow.
- [ ] **11a.4** Add install-prompt UI.
- [ ] **11a.5** Playwright PWA test (red→green).
- [ ] **11a.6** Chrome-devtools Lighthouse PWA audit ≥ 90.

### 11b — Expo
- [ ] **11b.1** Revive `apps/mobile/`; point at decoupled API.
- [ ] **11b.2** Sanctum token auth flow.
- [ ] **11b.3** Card list / detail / save mirror web.
- [ ] **11b.4** Use `@byoa/contract` types.

### 11c — iOS share extension
- [ ] **11c.1** Add Expo config plugin for share extension target.
- [ ] **11c.2** Extension reads shared URL → POST `/api/cards` with keychain token.
- [ ] **11c.3** Manual: share from Instagram → card appears in web feed within 5s.

## Phase 12 — render-trust-and-feedback-polish

### Restoration
- [ ] **12.r1** Vanish animation (AddModal 150ms exit).
- [ ] **12.r2** Optimistic card insert at top of feed on save.
- [ ] **12.r3** `SimilarCards` component (tag Jaccard + pgvector cosine).
- [ ] **12.r4** Re-analyze button polling on detail modal.
- [ ] **12.r5** Color category filter URL param.
- [ ] **12.r6** Cold-start prefetch (top 24 in localStorage).
- [ ] **12.r7** Graph layout position cache (localStorage, by card-set hash).
- [ ] **12.r8** Shake gesture for shuffle (mobile, use `lib/haptics.ts`).
- [ ] **12.r9** One-click focus panel + graph keyboard nav.

### New
- [ ] **12.n1** `<Skeleton />` family: `CardSkeleton`, `RowSkeleton`, `DetailSkeleton`, `GraphSkeleton`.
- [ ] **12.n2** `useOptimistic` wrappers for save/archive/delete/edit (React 19).
- [ ] **12.n3** `usePrefetchOnHover(cardId)` hook.
- [ ] **12.n4** `<EmptyState />` component with illustration + action.
- [ ] **12.n5** `<ErrorBoundary />` per route + per critical component.
- [ ] **12.n6** Network-aware skeleton timing.

### Enforcement
- [ ] **12.e1** `.ast-grep/no-bare-spinner.yml` — fixture triggers; real tree clean.
- [ ] **12.e2** `.ast-grep/optimistic-mutation.yml` — warn on missing `onMutate`.

### Verification
- [ ] **12.v1** Chrome-devtools: cold-load `/feed`, screenshot shows skeleton (not spinner, not blank).
- [ ] **12.v2** Chrome-devtools: save flow shows new card BEFORE API responds.
- [ ] **12.v3** Chrome-devtools: hover a card → network panel shows prefetch.
- [ ] **12.v4** Chrome-devtools: navigate to `/feed?q=nonsense` → beautiful EmptyState renders.
- [ ] **12.v5** Create ADR-013 (no spinners; skeleton or optimistic only).

**Done when**: every async surface ghosted, all mutations optimistic, all restoration items working, ast-grep clean.

---

# Cross-phase: documentation deliverables

Each phase MUST commit:
- A README delta (root or change-local, whichever the phase changes).
- An ADR if the phase introduces or formalizes a decision (see per-phase notes above).
- A PROGRESS.md entry summarizing the delta.

# Cross-phase: verification gates

Each phase MUST attach to its PR:
1. Test output (`php artisan test`, `pnpm test`, `pnpm playwright test`) — all green.
2. `ast-grep scan` output — clean for the phase's new rules.
3. Chrome DevTools MCP transcript covering the phase's verification commands.
4. (Phases with perf contracts) Lighthouse / bundle visualizer report attached.

# Cross-phase: rollback

Each phase MUST document in its PR description:
- The commit hash to revert to in case of prod failure.
- The migration rollback command if applicable.
- Whether a Coolify redeploy from the prior commit suffices, or whether DB restore is needed.
