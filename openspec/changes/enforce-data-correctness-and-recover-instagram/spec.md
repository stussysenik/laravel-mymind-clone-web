# Spec: BYOA Architecture Overhaul + Data Correctness + Recovery

> 12 phases. Read `README.md` first for the executive overview and principles.
> This document is the implementation contract.

## Ground truth (reproduce before touching code)

Run these. If counts disagree, **stop** and re-investigate.

```bash
# 1. Local connects to Hetzner via tunnel
php artisan tinker --execute="echo DB::table('cards')->count();"
# expected: 60

# 2. Prod sees the same 60
ssh -i ~/.ssh/opencode_deploy root@178.105.136.131 \
  "docker exec jy82miu5jpjwetpclk7gi2et-003211152232 \
   php artisan tinker --execute=\"echo DB::table('cards')->count();\""
# expected: 60

# 3. 669 unique Instagram shortcodes preserved in Supabase storage dump
ssh -i ~/.ssh/opencode_deploy root@178.105.136.131 \
  "docker exec s1w2j8oxy05xdomwpyf8m2oc psql -U perplexica -d byoa -tAc \
   \"SELECT count(DISTINCT split_part(name,'/',3)) FROM storage.objects WHERE bucket_id='images';\""
# expected: 669

# 4. Restored Supabase (qux) has 3,111 cards
curl -sI "https://quxaamiuzdzpzrccohbu.supabase.co/rest/v1/cards?select=id&limit=1" \
  -H "apikey: $SUPABASE_LEGACY_PUBLISHABLE_KEY" \
  -H "Authorization: Bearer $SUPABASE_LEGACY_PUBLISHABLE_KEY" \
  -H "Range-Unit: items" -H "Prefer: count=exact" \
  | grep -i content-range
# expected: content-range: 0-0/3111

# 5. Seeder currently crashes on schema mismatch
php artisan db:seed --class=DatabaseSeeder 2>&1 | grep -i 'description'
# expected: column "description" of relation "spaces" does not exist
```

## Shared tooling vocabulary (referenced throughout)

| Tool | Used for | Invocation |
|---|---|---|
| Pest / PHPUnit | PHP unit + feature tests | `php artisan test` |
| Vitest | Frontend unit tests | `pnpm test` |
| Playwright | E2E browser tests | `pnpm playwright test` |
| ast-grep | Code-structure invariants | `ast-grep scan` |
| oxlint / oxfmt | JS/TS lint + format | `pnpm oxlint && pnpm oxfmt` |
| Chrome DevTools MCP | Runtime UI verification | `mcp__chrome-devtools__*` tools |
| psql via Docker exec | DB invariants | `ssh ... docker exec s1w2j8oxy05xdomwpyf8m2oc psql ...` |
| curl | API contract checks | against `http://127.0.0.1:8000` (local) and `https://byoa.stussysenik.com` (prod) |

## Conventions

- **TDD is mandatory.** Red test before green code. Refactor with tests passing.
- **`code-is-proof`**: prefer type-level guarantees over runtime checks. Runtime checks only at system boundaries (HTTP, DB, FS, third-party APIs).
- **One PR per phase.** Phase numbers prefix branch names: `0-postgres-timescale-ha`, `0.5-decouple-frontend`, etc.
- **Documentation ships with code.** README delta + ADR delta in the same PR as the code change.
- **No `any`, no `as unknown as T`, no `// @ts-ignore`** except with a justifying comment + linked issue.
- **Every public function**: input branded type, output branded type or `Effect<R,E,A>` for async.

---

# Phase 0 — `swap-postgres-to-timescale-ha`

**Goal**: Swap the Coolify Postgres image to `timescale/timescaledb-ha:pg16` which bundles both `pgvector` and `timescaledb` extensions. Existing schema unchanged.

**Depends on**: nothing.

**Complexity**: 2h | ~30 LOC config | **Risk: Med** (downtime, restore-from-dump)

### Scope

- Switch container image in Coolify from `pgvector/pgvector:pg16` → `timescale/timescaledb-ha:pg16`.
- Take pre-migration `pg_dump` of `byoa` database.
- Recreate container with new image, restore dump.
- Verify `pgvector` extension still works.
- Verify `timescaledb` extension installs (`CREATE EXTENSION IF NOT EXISTS timescaledb`).
- Don't convert any tables to hypertables yet — that's per-phase opt-in.

### Curry–Howard discipline
- N/A (infra phase).

### TDD steps

1. **Red**: write `tests/Feature/Database/ExtensionsTest.php` asserting both `pgvector` and `timescaledb` extensions exist via `SELECT extname FROM pg_extension`.
2. **Green**: enable both extensions in a one-shot migration `2026_06_03_000000_enable_extensions.php`.
3. **Refactor**: ensure migration is idempotent (`IF NOT EXISTS`).

### Acceptance criteria

- [ ] `pg_dump` taken and stored at `/root/byoa_pre_timescale_dump_<timestamp>.sql.gz` on Hetzner host.
- [ ] New container running `timescaledb-ha:pg16` on same volume.
- [ ] Both extensions present: `SELECT extname FROM pg_extension WHERE extname IN ('vector','timescaledb');` returns 2 rows.
- [ ] `cards` row count unchanged (60).
- [ ] All existing tests pass (`php artisan test`).
- [ ] Prod `byoa.stussysenik.com` returns 200 after migration.

### Chrome DevTools MCP verification

```
mcp__chrome-devtools__new_page url=https://byoa.stussysenik.com
mcp__chrome-devtools__navigate_page url=https://byoa.stussysenik.com/login
mcp__chrome-devtools__list_console_messages
# expected: no 5xx errors, no "database connection" errors
mcp__chrome-devtools__take_screenshot
# expected: login page renders identically to pre-migration screenshot
```

### README + ADR delta

- README: stack table updated `pgvector/pgvector:pg16` → `timescale/timescaledb-ha:pg16`.
- **ADR-002**: "Postgres with pgvector + timescaledb, not SurrealDB primary" — created.

---

# Phase 0.5 — `decouple-frontend-from-backend`

**Goal**: Strip Inertia. Laravel becomes pure JSON API; React becomes standalone Vite SPA. Both consume a shared Zod contract auto-generated from PHP `spatie/laravel-data` classes.

**Depends on**: Phase 0.

**Complexity**: 16–24h | ~1200 LOC | **Risk: Med–High**

### Scope

- New monorepo structure:
  ```
  /apps/api/         ← Laravel (existing root moves here)
  /apps/web/         ← Vite SPA (Inertia stripped)
  /apps/mobile/      ← existing Expo (revived next phase)
  /packages/contract/ ← auto-generated Zod from PHP CardData
  /packages/ui/      ← shared components (Radix + CVA)
  ```
- Install `spatie/laravel-data` + `spatie/typescript-transformer` (Zod output).
- Define `App\Data\CardData`, `App\Data\SpaceData`, `App\Data\UserData` mirroring Eloquent models.
- Generate `/packages/contract/src/*.ts` (Zod schemas + inferred types) on `php artisan typescript:transform`.
- Wire `/api/*` routes for cards/spaces/auth/search; deprecate Inertia routes.
- Sanctum SPA auth: CSRF cookie endpoint + token-based for mobile.
- CORS config: allow `localhost:5173` (dev) and `byoa.stussysenik.com` (prod web origin).
- Vite SPA: React Router 7 in SPA mode (no SSR yet — see ADR-003).
- Update Coolify: two services — `byoa-api` (PHP) and `byoa-web` (static SPA on its own subdomain or path).

### Curry–Howard discipline

- Branded ID types: `CardId = string & { __brand: 'CardId' }` etc. Generated from PHP `Data` classes.
- Zod-inferred types are the SOLE source. No hand-written TS interfaces for API entities.
- Discriminated union for `CardType`: `'note' | 'article' | 'video' | 'website' | 'social' | 'book' | 'image' | 'product'`. Exhaustive matching enforced via TS strict.

### TDD steps

1. **Red**:
   - `tests/Feature/Api/CardEndpointsTest.php` — GET/POST/PATCH/DELETE `/api/cards` round-trip; assert response matches `CardData::class` shape via `expectsJsonStructure`.
   - `apps/web/src/__tests__/contract.test.ts` — import `CardSchema` from `/packages/contract/`; assert parsing a fixture API response succeeds.
   - `tests/Feature/Auth/SanctumSpaTest.php` — login via `POST /login`, hit `/api/user`, assert 200.
2. **Green**: implement.
3. **Refactor**: delete `app/Http/Controllers/InertiaController.php` and any remaining Inertia adapters. Remove `@inertiajs/*` deps.

### ast-grep evidence

```yaml
# .ast-grep/no-inertia-imports.yml
id: no-inertia-imports
language: typescript
rule:
  any:
    - pattern: import { $$$ } from '@inertiajs/react'
    - pattern: import { $$$ } from '@inertiajs/inertia'
severity: error
message: |
  Inertia is removed. Use TanStack Query + the shared Zod contract from /packages/contract.
```

- Fixture: `tests/fixtures/contract-import.test.ts` imports `CardSchema`; `ast-grep scan` reports zero violations against the real tree.

### Performance contract
- Vite SPA initial JS budget: **<150 KB** for the entry route. Measured via `vite-bundle-visualizer` in CI; fail PR if exceeded.

### Acceptance criteria

- [ ] All Inertia imports gone (`rg "@inertiajs" apps/web/` = empty).
- [ ] `/api/cards` returns JSON matching `CardSchema`.
- [ ] Login flow works against new SPA: cookie-based for web, token-based for mobile.
- [ ] CORS allows the dev origin (`http://localhost:5173`) and the prod origin (`https://byoa.stussysenik.com`).
- [ ] `pnpm typecheck` passes across all workspaces.
- [ ] Bundle visualizer report attached to PR; entry route ≤ 150 KB gzipped.

### Chrome DevTools MCP verification

```
mcp__chrome-devtools__new_page url=http://localhost:5173
mcp__chrome-devtools__list_network_requests
# expected: first paint requests include an XHR to http://localhost:8000/api/user (Sanctum)
mcp__chrome-devtools__navigate_page url=http://localhost:5173/feed
mcp__chrome-devtools__list_network_requests
# expected: XHR to /api/cards returns 200 with JSON content-type
mcp__chrome-devtools__list_console_messages
# expected: zero CORS errors, zero parsing errors
mcp__chrome-devtools__performance_start_trace
mcp__chrome-devtools__navigate_page url=http://localhost:5173/feed (reload)
mcp__chrome-devtools__performance_stop_trace
# expected: FCP < 1500ms, TTI < 3000ms on cable
```

### README + ADR delta

- README: stack section now shows two-service architecture; deployment section updated.
- **ADR-003**: "Decoupled Vite SPA, not RSC" — created with the tool-vs-content rationale.
- **ADR-004**: "Zod from spatie/laravel-data, not hand-written types" — created.

---

# Phase 1 — `single-source-of-truth`

**Goal**: Lock Hetzner `byoa` as canonical. Remove any code path that could reach a different DB.

**Depends on**: Phase 0.

**Complexity**: 3h | ~80 LOC | **Risk: Low**

### Scope

- Delete `byoa_development` SQLite file at repo root (orphan, 0 data).
- Strip from `.env.example`: `VITE_SUPABASE_*`, `DB_FEATURE_SQLITE/MYSQL/MARIADB/SQLSRV`.
- `config/database.php`: remove `sqlite/mysql/sqlsrv` connection blocks; pgsql only.
- New `app/Console/Commands/VerifyDatabase.php` → `php artisan db:verify`.
- Wire `db:verify` into `composer dev` and `pnpm dev` startup scripts.

### TDD steps

1. **Red**: `tests/Feature/Console/VerifyDatabaseTest.php` — asserts exit 0 against current `byoa` connection; exit 1 with stderr message when DB name overridden to `wrong_db`.
2. **Red**: `tests/Unit/Config/DatabaseConfigTest.php` — asserts `config('database.connections')` has exactly one key (`pgsql`).
3. **Green**: implement.

### ast-grep evidence

```yaml
# .ast-grep/single-db-driver.yml
id: single-db-driver
language: php
rule:
  any:
    - pattern: "'driver' => 'sqlite'"
    - pattern: "'driver' => 'mysql'"
    - pattern: "'driver' => 'sqlsrv'"
not:
  inside:
    has:
      regex: 'config/database\.php$'
severity: error
```

- Fixture: `tests/fixtures/bad_driver.php` triggers; real tree clean.

### Acceptance criteria

- [ ] `php artisan db:verify` exits 0.
- [ ] `byoa_development` file deleted.
- [ ] `rg -i 'supabase' .env .env.example .env.defaults` returns empty.
- [ ] `ast-grep scan` clean.

### Chrome DevTools MCP verification
- N/A (backend-only phase).

### README + ADR delta

- README: deployment section gains a "Database" subsection with the canonical connection details.
- **ADR-001**: "Monolith on Hetzner, not microservices, not BaaS" — created.

---

# Phase 2 — `enforce-card-invariant`

**Goal**: A card without `{title, url, image|carousel}` cannot exist. Three runtime layers + two compile-time layers.

**Depends on**: Phase 1.

**Complexity**: 6h | ~150 LOC | **Risk: Med** (need pre-flight of existing 60)

### Scope

- Migration `2026_06_03_000002_add_card_invariant_constraints.php`:
  ```sql
  ALTER TABLE cards ADD CONSTRAINT cards_metadata_complete CHECK (
    title IS NOT NULL AND title <> ''
    AND (url IS NOT NULL OR type = 'note')
    AND (
      image_url IS NOT NULL
      OR jsonb_array_length(COALESCE(metadata->'images', '[]'::jsonb)) > 0
      OR type = 'note'
    )
  );
  ```
- Pre-flight in migration `up()`: `SELECT id FROM cards WHERE NOT (<predicate>);` — fail loud with row IDs if any violate.
- `app/Models/Card.php`: `static::saving(function ($card) { ... throw new InvariantViolation })`.
- `app/Actions/SaveCardAction.php`: PHPDoc declaring "sole write path for cards"; validates invariant before delegate.
- `app/Exceptions/InvariantViolation.php` (typed exception).
- `apps/web/src/types/Card.ts`: discriminated union with exhaustive matching helper.

### Curry–Howard discipline

- `type Card = NoteCard | ArticleCard | SocialCard | ...` discriminated by `type`. Each variant has its own required-field shape (a `NoteCard` doesn't need `url`; an `ArticleCard` does).
- Exhaustive switches use the `assertNever(x: never)` pattern; missing a case = TS error.

### TDD steps

1. **Red**: `tests/Feature/Models/CardInvariantTest.php` — Eloquent `Card::create(['title' => null, 'type' => 'article'])` throws `InvariantViolation`.
2. **Red**: `tests/Feature/Database/CardCheckConstraintTest.php` — raw `DB::table('cards')->insert([...invalid...])` raises `QueryException` with Postgres error code `23514`.
3. **Red**: `apps/web/src/__tests__/exhaustive-card-handler.test.ts` — adding a new card type without updating a switch yields a TS error in CI.
4. **Green**: ship migration + model event + types.

### ast-grep evidence

```yaml
# .ast-grep/no-direct-card-create.yml
id: no-direct-card-create
language: php
rule:
  any:
    - pattern: Card::create($$$)
    - pattern: Card::updateOrCreate($$$)
    - pattern: Card::firstOrCreate($$$)
    - pattern: DB::table('cards')->insert($$$)
not:
  any:
    - inside: { has: { regex: 'app/Actions/SaveCardAction\.php$' } }
    - inside: { has: { regex: 'database/seeders/.*\.php$' } }  # seeders allowed but should also call SaveCardAction
severity: error
message: Card writes must go through SaveCardAction. See ADR-006.
```

### Performance contract
- CHECK constraint adds < 1 ms to single-row insert (measured via `EXPLAIN ANALYZE`).

### Acceptance criteria

- [ ] All 60 existing cards pass the CHECK (pre-flight).
- [ ] Invariant test suite green at every layer (DB / model / TS).
- [ ] `ast-grep scan` clean.
- [ ] Migration is reversible (`migrate:rollback` works).

### Chrome DevTools MCP verification
- N/A (no UI change yet; visible in Phase 5+).

### README + ADR delta

- README: "Invariants" section added — names the three runtime + two compile-time layers.
- **ADR-005**: "Three-layer card invariant" — created.
- **ADR-006**: "SaveCardAction as sole write path" — created.

---

# Phase 3 — `repair-seeder-schema-parity`

**Goal**: Unblock the seeder. Reconcile the 741-line uncommitted diff. Make seeds idempotent.

**Depends on**: Phases 1, 2.

**Complexity**: 4h | ~200 LOC delta (mostly reconciling existing diff) | **Risk: Low**

### Scope

- Migration `2026_06_03_000001_add_description_to_spaces.php` — adds `description TEXT NULL`.
- Run `\d spaces` vs the seeder's `Space::updateOrCreate(...)` to identify ANY other missing columns; add them in this same migration.
- Reconcile uncommitted diffs:
  - `database/seeders/DatabaseSeeder.php` (+232) — keep richer card metadata; route all card writes through `SaveCardAction::handle()`; ensure idempotency via `updateOrCreate`.
  - `app/Services/EnrichmentService.php` (+47) — keep enrichment improvements that respect the EmbedderInterface boundary; drop anything that bypasses `SaveCardAction`.
  - `app/Services/PlatformService.php` (+50) — keep Instagram/Twitter/YouTube enrichment improvements.
  - `app/Actions/SaveCardAction.php` (+57) — already in the path; verify it enforces the Phase 2 invariant.
- Frontend uncommitted diffs (`Card.tsx`, `CardDetailModal.tsx`, `Feed/Index.tsx`): NOT touched in this phase; reconciled in Phases 3.5, 5, 6 respectively.

### TDD steps

1. **Red**: `tests/Feature/DatabaseSeederTest.php` — runs `Artisan::call('db:seed')`; asserts no exception; asserts seeded card count > 0; asserts every seeded card passes the Phase 2 invariant.
2. **Red**: re-run the seeder a second time; assert no duplicate rows (idempotency).
3. **Green**: add migration + reconcile diffs.
4. **Refactor**: `git status` must be clean for backend files at phase end (frontend uncommitted hunks survive for later phases).

### Acceptance criteria

- [ ] `php artisan migrate:fresh --seed` exits 0.
- [ ] Seed → seed → assert no duplicates.
- [ ] Every seeded card satisfies Phase 2 invariant.
- [ ] No backend files in `git status`.

### Chrome DevTools MCP verification

```
mcp__chrome-devtools__navigate_page url=http://localhost:5173/feed
mcp__chrome-devtools__take_snapshot
# expected: seeded cards visible in grid; counts match seeder
mcp__chrome-devtools__list_console_messages
# expected: zero errors
```

### README + ADR delta

- README: "Seed data" subsection — `php artisan migrate:fresh --seed` produces a deterministic showcase set.

---

# Phase 3.5 — `restore-feed-views`

**Goal**: Restore the list view (already coded in uncommitted diff at `Feed/Index.tsx:215-239`); build table view with real thumbnail column. Both on the **main feed**, not just search.

**Depends on**: Phase 3.

**Complexity**: 6h | ~250 LOC | **Risk: Low**

### Scope

- Reconcile the uncommitted `Feed/Index.tsx` (+225) hunk that adds grid/list toggle.
- Extract `<FeedViewToggle />` component (grid / list / table) into `/packages/ui/components/`.
- Build new `<TableView />`:
  - Real `<img>` thumbnail column (not boolean).
  - Sortable columns: thumbnail, title, type, source domain, created, tags.
  - Sticky header on scroll.
  - Row click opens detail modal.
  - Keyboard nav: ↑/↓ rows, Enter to open.
- Persist view choice in `localStorage` under `byoa.feedView`; URL-syncs via `?view=table` query param.

### Curry–Howard discipline

- `FeedView = 'grid' | 'list' | 'table'`; exhaustive render switch.
- Sort state: `{ column: keyof CardData; direction: 'asc' | 'desc' }`; column is type-narrowed to actual `CardData` keys.

### TDD steps

1. **Red**: `apps/web/src/__tests__/FeedViewToggle.test.tsx` — rendering, toggling, localStorage persistence.
2. **Red**: Playwright `e2e/feed-views.spec.ts` — visits `/feed`, toggles to table, asserts thumbnails render (img src non-empty), sorts by title, reloads, asserts table view persists.
3. **Green**: implement.

### Performance contract
- Table view virtualized via `@tanstack/react-virtual` once rows exceed 100. For ≤24 (one page), no virtualization needed.

### Acceptance criteria

- [ ] Toggle visible on `/feed` header.
- [ ] List view renders rows with thumbnails (the existing uncommitted version).
- [ ] Table view renders sortable columns with image thumbnails.
- [ ] Choice persists across reload.
- [ ] Keyboard nav works in table view.

### Chrome DevTools MCP verification

```
mcp__chrome-devtools__navigate_page url=http://localhost:5173/feed
mcp__chrome-devtools__click selector='[aria-label="Table view"]'
mcp__chrome-devtools__take_screenshot
# expected: table with thumbnail column, not booleans
mcp__chrome-devtools__evaluate_script script="document.querySelectorAll('table img').length"
# expected: > 0
mcp__chrome-devtools__navigate_page url=http://localhost:5173/feed  (reload)
mcp__chrome-devtools__take_snapshot
# expected: table view still active (persisted)
```

### README + ADR delta

- README: feature list mentions three view modes.

---

# Phase 4 — `import-3111-cards-from-supabase`

**Goal**: Pull 3,111 cards from restored Supabase project `quxaamiuzdzpzrccohbu` into Hetzner `byoa.cards`. Use REST API + `SaveCardAction`. Resumable, idempotent.

**Depends on**: Phases 1, 2, 3.

**Complexity**: 8h | ~300 LOC | **Risk: Med** (rate limits, schema mapping edge cases)

### Scope

- New command `app/Console/Commands/ImportFromSupabase.php` → `php artisan cards:import-from-supabase [--dry-run] [--limit=N] [--since=DATE]`.
- Behavior:
  1. Reads pages of 1,000 from `https://qux.../rest/v1/cards?order=created_at.asc&limit=1000&offset=N`.
  2. Maps Supabase row → `CardData` DTO (normalize JSON `metadata`, tags, enrichment fields).
  3. Calls `SaveCardAction::handle($cardData)` — invariant enforced.
  4. Skips rows where Hetzner already has a card with matching `external_id` (Supabase UUID stored in `metadata.external_id`).
  5. Logs to `storage/logs/import-supabase.log`; emits structured summary `{processed, created, skipped, failed, failed_ids: []}`.
- Side-table `import_progress (external_id UUID, status TEXT, error TEXT)` for retry visibility.
- **Fallback for missing images**: if Supabase row has no `image_url` but `byoa.storage.objects` has matching paths (`instagram/{user}/{shortcode}/*`), populate `metadata.source_blob_paths` and `metadata.images` from those.

### Curry–Howard discipline

- `type SupabaseCardRow` ≠ `type CardData`. Explicit `fromSupabaseRow(row: SupabaseCardRow): CardData` function. Mapping is total: missing fields → typed defaults, never `undefined`.

### TDD steps

1. **Red**: `tests/Feature/Console/ImportFromSupabaseTest.php`:
   - Mocks Supabase REST responses with 3 fixture rows.
   - Asserts 3 cards created, each passes invariant, each has `metadata.external_id`.
2. **Red**: re-run; assert 0 new cards (idempotent by `external_id`).
3. **Red**: simulate Supabase 429 on row 2; assert row 1 + 3 succeed, row 2 retried, summary correct.
4. **Green**: implement.
5. **Live dry-run gate**: `php artisan cards:import-from-supabase --dry-run --limit=10` → manual spot-check the 10 mapped rows before lifting limit.

### Performance contract
- Throttled to ≤ 5 RPS against Supabase REST (default Supabase rate limits).
- Full import target: ≤ 15 minutes for 3,111 rows.

### Acceptance criteria

- [ ] After full run: `DB::table('cards')->count() ≈ 3171` (3,111 imported + ~60 pre-existing minus duplicates).
- [ ] ≥ 95% of imported cards have non-null `image_url` OR populated `metadata.images`.
- [ ] Zero invariant violations recorded in import log.
- [ ] Spot-check 10 random imported cards manually: title, URL, image all render in feed.

### Chrome DevTools MCP verification

```
mcp__chrome-devtools__navigate_page url=http://localhost:5173/feed
mcp__chrome-devtools__evaluate_script script="document.querySelectorAll('[data-testid=card]').length"
# expected: 24 (first page)
mcp__chrome-devtools__evaluate_script script="document.querySelectorAll('[data-testid=card] img').length"
# expected: > 20 (most cards have images)
mcp__chrome-devtools__list_network_requests
# expected: /api/cards?page=1 returns ~3000 total_pages
mcp__chrome-devtools__take_screenshot
# expected: real cards visible, real images, no placeholder boxes
```

### README + ADR delta

- README: data-recovery story documented; numbers updated (60 → ~3,171).

---

# Phase 5 — `restore-detail-modal`

**Goal**: Detail modal opens on card click, renders full metadata + carousel, fully a11y.

**Depends on**: Phase 4.

**Complexity**: 8h | ~400 LOC delta | **Risk: Med** (reconcile 292-line uncommitted diff)

### Scope

- Reconcile uncommitted `CardDetailModal.tsx` (+292).
- Required behavior:
  - Opens on card click; click event wired from Card / Feed / ListView / TableView.
  - Renders: title, content/caption, source URL (linkable, opens new tab with `rel="noopener noreferrer"`), full-res image, carousel arrows for `metadata.images.length > 1`, tags (clickable → filter feed), all metadata fields.
  - Re-analyze button polls enrichment status (restore behavior from `0cf3155`).
  - ImageLightbox integration: click image → fullscreen lightbox with pinch-zoom (existing `ImageLightbox.tsx`).
  - Closes on: Esc, backdrop click, X button.
  - Focus trap; first focusable element receives focus on open; focus returns to triggering card on close.
  - ARIA: `role="dialog"`, `aria-modal="true"`, `aria-labelledby` → title id.

### TDD steps

1. **Red**: Playwright `e2e/card-detail-modal.spec.ts` covers:
   - Click first card → modal open with `[role=dialog]` visible.
   - Title text matches `[data-testid=card-title]`.
   - Carousel: arrows visible iff `images.length > 1`; pressing → cycles.
   - Esc closes; focus returns to card.
2. **Red**: Vitest `CardDetailModal.test.tsx` — props-only render assertions.
3. **Green**: reconcile diff to pass.

### Performance contract
- Modal mount + first paint: < 100 ms on a card already in viewport (preloaded by Phase 12 hover-prefetch).

### Acceptance criteria

- [ ] Playwright + Vitest green.
- [ ] Zero console errors across open/close cycle.
- [ ] Manual chrome-devtools verification on three card types (note, social-with-carousel, website).

### Chrome DevTools MCP verification

```
mcp__chrome-devtools__navigate_page url=http://localhost:5173/feed
mcp__chrome-devtools__click selector='[data-testid=card]:first-child'
mcp__chrome-devtools__take_snapshot
# expected: modal visible with role=dialog
mcp__chrome-devtools__evaluate_script script="document.querySelector('[role=dialog] [data-testid=card-title]').textContent"
# expected: non-empty title string
mcp__chrome-devtools__press_key key=Escape
mcp__chrome-devtools__take_snapshot
# expected: modal closed; focus on the original card
mcp__chrome-devtools__list_console_messages
# expected: zero errors throughout
```

### README + ADR delta

- README: "Detail view" feature mentioned in feature list.

---

# Phase 6 — `fix-search-debounce-and-views`

**Goal**: Search input no longer storms re-renders. Trailing-edge debounce + `useDeferredValue` + abort-in-flight via `AbortController`.

**Depends on**: Phase 5.

**Complexity**: 4h | ~120 LOC | **Risk: Low**

### Scope

- New hook `apps/web/src/hooks/useDebouncedValue.ts` (trailing, default 250 ms).
- New hook `apps/web/src/hooks/useAbortableQuery.ts` (TanStack Query wrapper that aborts the previous request on dep change).
- New XState machine `apps/web/src/machines/searchMachine.ts`: `idle → typing → debouncing → fetching → results | error`.
- Refactor search input on `/feed` to compose these three.
- Bonus: while at it, ensure search results inherit the Phase 3.5 view-toggle (grid/list/table).

### TDD steps

1. **Red**: Vitest for `useDebouncedValue` — N updates in 100ms; only the last fires after delay.
2. **Red**: Vitest for `searchMachine` — typing transitions to `debouncing`; flush → `fetching`; success → `results`.
3. **Red**: Playwright — type "abcdef" fast in search; assert ≤ 2 fetches to `/api/cards?q=`.
4. **Green**: implement.

### Performance contract
- Per-keystroke render cost: < 1 ms (measured via React DevTools Profiler).
- Network requests per typing burst: ≤ 2.

### Acceptance criteria

- [ ] All tests green.
- [ ] Search results inherit view toggle.

### Chrome DevTools MCP verification

```
mcp__chrome-devtools__navigate_page url=http://localhost:5173/feed
mcp__chrome-devtools__fill selector='[data-testid=search-input]' text='instagram'
# (simulates rapid typing)
mcp__chrome-devtools__list_network_requests
# expected: at most 2 requests to /api/cards?q=
mcp__chrome-devtools__list_console_messages
# expected: zero "Maximum update depth" warnings
```

### README + ADR delta

- README: "Search" feature documented.

---

# Phase 7 — `surrealdb-shadow-deploy` (optional, parallel-eligible)

**Goal**: Deploy SurrealDB on Coolify alongside Postgres. Shadow-write cards. Build ONE experimental feature against it (graph live updates).

**Depends on**: Phases 1, 2, 4.

**Complexity**: 6h | ~200 LOC | **Risk: Low** (purely additive)

### Scope

- Coolify: new service `byoa-surrealdb` from `surrealdb/surrealdb:latest`.
- `SurrealClient` wrapper in `app/Services/SurrealClient.php` (HTTP).
- Shadow write inside `SaveCardAction`: after Postgres write succeeds, fire-and-forget mirror to SurrealDB (queued job; failures logged, don't block).
- Experiment: SurrealDB live query for "card added" → frontend SSE/WS endpoint → optimistic feed update without polling.

### TDD steps

1. **Red**: `tests/Feature/Services/SurrealClientTest.php` — writes a card, reads it back; asserts shape.
2. **Red**: shadow-write integration test — `SaveCardAction::handle()` results in both Postgres row and SurrealDB record.
3. **Green**: implement.

### Acceptance criteria

- [ ] SurrealDB container healthy in Coolify.
- [ ] Shadow writes mirror successfully (≥ 99% match rate over 24h).
- [ ] Live-query feature works on `/feed`: open feed in two tabs, save in one, second tab updates without manual refresh.

### Chrome DevTools MCP verification

```
mcp__chrome-devtools__new_page url=http://localhost:5173/feed  (tab A)
mcp__chrome-devtools__new_page url=http://localhost:5173/feed  (tab B)
mcp__chrome-devtools__select_page tab-A
mcp__chrome-devtools__click selector='[data-testid=add-card-button]'
# ... save a card ...
mcp__chrome-devtools__select_page tab-B
mcp__chrome-devtools__wait_for selector='[data-testid=card]:first-child:contains("...")' timeout=5000
# expected: new card appears in tab B without reload
```

### README + ADR delta

- **ADR-007**: "SurrealDB as shadow, not replacement" — created.

---

# Phase 8 — `dry-schema-stack-consolidation` (the big one)

**Goal**: Lock the final stack. spatie/laravel-data → Zod. Effect.ts for structured async. Radix wrapped behind `/packages/ui`. CVA enforcement. Gemini-only embedder. React Compiler. TanStack Query. Pick Zustand+Jotai with the principled split.

**Depends on**: Phases 0.5, 2, 4.

**Complexity**: 20–30h | ~2000 LOC delta | **Risk: High** (touches everything)

### Scope (this is a big phase; consider 4 sub-PRs)

**8a — Schema & validation**
- Confirm spatie/laravel-data + Zod export pipeline (done in 0.5; verify exhaustive coverage).
- Replace any `z.any()` / `as any` with proper schemas.
- TS strict mode + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes`.
- Branded types for all IDs.

**8b — Effect.ts for structured async**
- Install `effect` package.
- Wrap HTTP client: `Effect<R, HttpError, Response>`.
- Wrap enrichment pipeline: typed errors (`RateLimitError | ParseError | TimeoutError`).
- Wrap file uploads (chunked, retry, abort).
- Boundary rule documented in ADR: Effect for structured async only; not for UI events.

**8c — Design system**
- Move all Radix-derived components into `/packages/ui/components/{Button,Dialog,Menu,Popover,Select,...}`.
- Each has CVA variants defined in `/packages/ui/variants/{name}.variants.ts`.
- App code imports from `@byoa/ui`, never from `@radix-ui/*` directly.
- React Aria escape hatch for components Radix lacks (document any usage in ADR).

**8d — State management & perf**
- Zustand stores in `/apps/web/src/stores/` (theme, user prefs, modal-open, selected-space, active-card-id).
- Jotai atoms in `/apps/web/src/atoms/` (filtered-cards, graph-node-positions, visible-viewport, search-facets).
- XState machines (only 3): `cardLifecycle`, `searchInput`, `graphView`.
- Install `babel-plugin-react-compiler`; verify build with `react-compiler-healthcheck`.
- Install TanStack Query; replace any raw `fetch` in components.
- UnoCSS with `@unocss/preset-tachyons` + Wind4 preset. Mobile-first variants required (`-ns`, `-m`, `-l`).

**8e — Embedder consolidation**
- `EmbedderInterface` defined once.
- `GeminiEmbedder` is the sole implementation in production.
- Delete NVIDIA NIM, Zhipu paths (keep for reference in archived branch, removed from main).
- Pin `gemini-embedding-001` (stable), not `-exp-03-07`.

### Curry–Howard discipline

- This is THE phase where types-as-proofs lives.
- No `any` anywhere — oxlint rule `no-explicit-any` set to error.
- All async returns `Effect<R, E, A>` or `Promise<Result<A, E>>`.
- All IDs branded; raw `string` IDs are a type error in any model/handler.
- Exhaustive `switch` on all discriminated unions; `assertNever(x: never)` in default.

### ast-grep evidence

```yaml
# .ast-grep/enforce-cva.yml
id: enforce-cva
language: typescript
rule:
  pattern: className={cn($$$)}
  has:
    kind: conditional_expression
not:
  inside:
    has:
      regex: '/packages/ui/variants/'
severity: error
message: |
  Conditional className composition must go through `cva()` variants.
  Define in /packages/ui/variants/{component}.variants.ts.
```

```yaml
# .ast-grep/no-direct-radix-import.yml
id: no-direct-radix-import
language: typescript
rule:
  pattern: import { $$$ } from '@radix-ui/$$$'
not:
  inside:
    has:
      regex: '/packages/ui/components/'
severity: error
message: App code must import from @byoa/ui, not @radix-ui directly.
```

```yaml
# .ast-grep/no-direct-embedder.yml
id: no-direct-embedder
language: php
rule:
  any:
    - pattern: new GeminiEmbedder($$$)
    - pattern: GeminiEmbedder::$$
not:
  inside:
    has:
      regex: 'app/Services/EnrichmentService\.php$|app/Providers/.*\.php$'
severity: error
message: Inject EmbedderInterface, don't instantiate concrete embedder.
```

### Performance contract
- Initial JS for `/feed`: **< 100 KB** gzipped (down from 150 KB budget in 0.5).
- Lighthouse Performance score: ≥ 95 on desktop, ≥ 85 on mobile (throttled).
- Time-to-Interactive on `/feed`: < 2.5 s on 4G throttled.

### Acceptance criteria

- [ ] All sub-PRs (8a-8e) merged green.
- [ ] `pnpm oxlint && pnpm typecheck && ast-grep scan` all clean.
- [ ] Lighthouse run attached to final PR; scores meet thresholds.
- [ ] React Compiler verified: `pnpm exec react-compiler-healthcheck` reports >90% of components optimized.
- [ ] Bundle visualizer report attached; no single chunk > 50 KB except `react`, `react-dom`.

### Chrome DevTools MCP verification

```
mcp__chrome-devtools__navigate_page url=http://localhost:5173/feed
mcp__chrome-devtools__performance_start_trace
mcp__chrome-devtools__navigate_page url=http://localhost:5173/feed  (reload)
mcp__chrome-devtools__performance_stop_trace
mcp__chrome-devtools__performance_analyze_insight
# expected: LCP < 2.5s, FCP < 1s, CLS < 0.1, TBT < 200ms
mcp__chrome-devtools__lighthouse_audit category=performance
# expected: score >= 95
mcp__chrome-devtools__list_console_messages
# expected: zero React warnings, zero a11y violations
```

### README + ADR delta

- README: full stack section rewritten with the locked architecture.
- **ADR-008**: "Effect.ts for structured async only" — created.
- **ADR-009**: "Zustand for store, Jotai for atomic" — created.
- **ADR-010**: "Radix wrapped in /packages/ui, never direct" — created.
- **ADR-011**: "Gemini-only embedder behind interface" — created.
- **ADR-012**: "React Compiler + TanStack Query" — created.

---

# Phase 9 — `ml-sophistication-and-portfolio-docs`

**Goal**: Add ML/AI sophistication signals. Write all 12 ADRs. Rewrite README as portfolio piece.

**Depends on**: Phases 4, 8.

**Complexity**: 12h | ~600 LOC + 1500 lines docs | **Risk: Med**

### Scope

**9a — ML sophistication**
- Schema: add `cards.embedding_version TEXT NULL`, default current Gemini model id.
- Re-embedding migration command: `php artisan cards:reembed --version=gemini-embedding-001`.
- Critic-gated enrichment (restore from commit `7064d47`): every enrichment output passes a critic pass; sub-threshold outputs land in `enrichment_review_items` for manual review.
- Confidence calibration in UI: cards with `title_confidence < 0.7` show a subtle badge; clickable opens re-analyze flow.
- RAG with reranking: semantic search retrieves top 50 by cosine; reranks by BM25 score blended with metadata recency.
- Eval pipeline: `php artisan enrichment:eval` runs a fixed prompt-set (`tests/fixtures/enrichment-eval-set.json`); compares against baseline; fails CI if BLEU/cosine drops > 5%.

**9b — Docs**
- Rewrite root `README.md` (the project README, not this change's README):
  - Hero with screenshot
  - Live demo link
  - Stack table with "why this tool" sentence each
  - Architecture diagram (mermaid)
  - Engineering principles (the table from this change's README)
  - Notes for reviewers section
  - Local dev quickstart
- `ARCHITECTURE.md` at repo root: system diagram, data flow, enrichment pipeline diagram.
- All 12 ADRs in `docs/adr/`: `0001-monolith-not-microservices.md` through `0012-tachyons-mobile-first.md`.
- 90-second Loom recording linked from README (manual step; PR description includes the link).

### Curry–Howard discipline
- `EmbeddingVersion = string & { __brand: 'EmbeddingVersion' }`.
- `type EvalResult = { passed: true; metrics: M } | { passed: false; reason: R }` — narrow before any "ship" branch.

### TDD steps

1. **Red**: `tests/Feature/Enrichment/EvalPipelineTest.php` — runs eval against fixture; asserts metrics computed; asserts CI gate triggers on synthetic regression.
2. **Red**: `tests/Feature/Enrichment/ReembeddingTest.php` — re-embed a card; assert version updated; assert vector dimension correct.
3. **Green**: implement.

### Acceptance criteria

- [ ] All 12 ADRs present in `docs/adr/` with: Status, Context, Decision, Consequences sections.
- [ ] `README.md` (root) rewritten; screenshots attached; live demo link works.
- [ ] `ARCHITECTURE.md` with mermaid diagrams.
- [ ] Eval pipeline runs in CI; baseline metrics committed.
- [ ] Confidence badges visible in UI (chrome-devtools verification below).

### Chrome DevTools MCP verification

```
mcp__chrome-devtools__navigate_page url=http://localhost:5173/feed
mcp__chrome-devtools__take_snapshot
# expected: some cards show a small "low confidence" badge
mcp__chrome-devtools__click selector='[data-testid=low-confidence-badge]:first-of-type'
mcp__chrome-devtools__take_snapshot
# expected: re-analyze flow opens
```

### README + ADR delta
- This phase IS the README + ADR work.

---

# Phase 10 — `self-host-observability` — DEFERRED

**Status**: deferred to a separate follow-up openspec change (`self-host-observability-glitchtip-plausible`).

**Rationale**: full Sentry + PostHog won't fit on current CPX22 (need CCX33 upgrade). User's preference: defer, use GlitchTip + Plausible later. Documented here for traceability.

---

# Phase 11 — `ship-pwa-and-expo-native-share`

**Goal**: PWA installable + Android share target. Expo app revived + iOS share extension that POSTs to `/api/cards`.

**Depends on**: Phases 0.5, 4.

**Complexity**: 16h | ~800 LOC | **Risk: Med** (App Store submission for share extension)

### Scope

**11a — PWA**
- Install `vite-plugin-pwa`.
- `manifest.json`: name, short_name, theme_color, icons (192, 512, maskable).
- Service worker: cache-first for static, network-first for `/api/*` with 5s timeout fallback to cache.
- `share_target`: registers as Android share endpoint; receives shared URL/image and opens AddCard flow.
- Install prompt UI.

**11b — Expo app revival**
- `apps/mobile/` revived; points at the decoupled API contract.
- Auth via Sanctum token endpoint.
- Card list, detail, save flows mirror web.
- Uses shared `@byoa/contract` package for types.

**11c — iOS Share Extension**
- Expo config plugin (`expo-share-extension` or custom config plugin) adds native share extension target.
- Extension reads shared URL, POSTs to `/api/cards` with auth token from keychain.
- App icon appears in iOS share sheet from Instagram, Safari, etc.

### TDD steps

1. **Red**: Playwright PWA test — manifest validates, install prompt appears after engagement criteria, service worker registers.
2. **Red**: Expo Jest test — share-extension handler maps shared URL → API call.
3. **Green**: implement.

### Performance contract
- PWA install size: < 2 MB.
- Service worker first-paint penalty: < 50 ms.

### Acceptance criteria

- [ ] PWA installable on Android Chrome.
- [ ] Share-from-Chrome → BYOA Add flow works.
- [ ] Expo app builds for iOS + Android.
- [ ] iOS share extension visible in share sheet from Instagram app.
- [ ] Manual test: share an Instagram post → card appears in web feed within 5 seconds.

### Chrome DevTools MCP verification

```
mcp__chrome-devtools__navigate_page url=http://localhost:5173/feed
mcp__chrome-devtools__evaluate_script script="navigator.serviceWorker.controller?.scriptURL"
# expected: non-null SW URL
# Application panel manual: verify manifest valid; share_target present
mcp__chrome-devtools__lighthouse_audit category=pwa
# expected: PWA score >= 90
```

### README + ADR delta
- README: "Native" section added — three-client architecture explained.

---

# Phase 12 — `render-trust-and-feedback-polish`

**Goal**: Restore lost UX work. Build the missing polish. App feels SvelteKit-fast: skeletons not spinners, optimistic mutations, prefetch on hover, beautiful empty/error states, no blank screens.

**Depends on**: Phases 5, 8.

**Complexity**: 12h | ~600 LOC | **Risk: Low**

### Scope

**Restoration (from git, see README inventory table)**
- Vanish animation on AddModal (150 ms exit).
- Optimistic card insert at top of feed on save.
- `SimilarCards` component (tag Jaccard + pgvector cosine).
- Re-analyze button polling on detail modal.
- Color category filter (`?colorCategory=warm|cool|monochrome|vibrant`).
- Cold-start prefetch (top 24 cards in localStorage, hydrate before API responds).
- Graph layout position cache (localStorage, key by card-set hash).
- Shake gesture for shuffle (mobile only; use existing `lib/haptics.ts`).
- One-click focus panel + keyboard nav on graph.

**New builds**
- `<Skeleton />` component family (Tachyons-shimmer): `<CardSkeleton />`, `<RowSkeleton />`, `<DetailSkeleton />`.
- `<EmptyState />`: illustrated, with a primary action.
- `<ErrorBoundary />` per route + per critical component.
- `useOptimistic` wrappers for save / archive / delete / edit.
- `usePrefetchOnHover(cardId)` — hover → `queryClient.prefetchQuery(['card', cardId])`.
- Network-aware skeleton timing — display skeleton immediately, replace at first content paint.

### Curry–Howard discipline
- `RemoteData<T, E> = Idle | Loading | Success<T> | Failure<E>` — exhaustive rendering per state, no "what if loading and error?" ambiguity.

### ast-grep evidence

```yaml
# .ast-grep/no-bare-spinner.yml
id: no-bare-spinner
language: typescript
rule:
  any:
    - pattern: <Spinner />
    - pattern: <CircularProgress />
    - pattern: <Loader />
severity: error
message: |
  No spinners. Use <Skeleton /> from @byoa/ui or optimistic UI.
  See Phase 12 in spec and ADR-013.
```

```yaml
# .ast-grep/optimistic-mutation.yml
id: optimistic-mutation
language: typescript
rule:
  pattern: useMutation({ mutationFn: $$$, $$$ })
  not:
    has:
      pattern: onMutate: $$$
severity: warn
message: Consider adding onMutate for optimistic update. See ADR-013.
```

### Performance contract
- First Contentful Paint (cold): < 1000 ms.
- Skeleton render to first real content: < 300 ms on cached data.
- Prefetch-on-hover saves ≥ 200 ms on subsequent navigation.

### Acceptance criteria

- [ ] Every async surface in `/apps/web/src/` shows a skeleton before content.
- [ ] All mutations (save / archive / delete / edit) are optimistic.
- [ ] Empty states designed (not just text); error boundaries catch.
- [ ] All restoration items from git restored and verified.
- [ ] ast-grep clean on both no-bare-spinner and optimistic-mutation rules.

### Chrome DevTools MCP verification

```
mcp__chrome-devtools__navigate_page url=http://localhost:5173/feed
mcp__chrome-devtools__take_screenshot  # capture initial paint
# expected: skeleton rectangles visible, NOT a spinner or blank
mcp__chrome-devtools__wait_for selector='[data-testid=card]:first-of-type' timeout=3000
mcp__chrome-devtools__take_screenshot  # capture content paint
# expected: real cards now visible

# Optimistic test
mcp__chrome-devtools__click selector='[data-testid=add-card-button]'
mcp__chrome-devtools__fill selector='[data-testid=card-url-input]' text='https://example.com/test'
mcp__chrome-devtools__click selector='[data-testid=save-button]'
mcp__chrome-devtools__take_snapshot  # immediately
# expected: new card already at top of feed BEFORE the API responds

# Empty state
mcp__chrome-devtools__navigate_page url=http://localhost:5173/feed?q=zzzzzzzzznoresults
mcp__chrome-devtools__take_screenshot
# expected: beautiful EmptyState with illustration + action, not a blank page
```

### README + ADR delta

- README: "Polish & feel" section added.
- **ADR-013**: "No spinners; skeleton or optimistic only" — created.

---

# Risks & mitigations (global)

| Risk | Phase | Mitigation |
|---|---|---|
| Existing 60 cards violate new CHECK constraint | 2 | Migration `up()` pre-flights; fails loud with row IDs before constraint applies. |
| Supabase rate-limits the 3K import | 4 | Throttled to 5 RPS; retry queue; resumable. |
| Inertia removal breaks auth in transition | 0.5 | Run Inertia and SPA side-by-side for one PR; cut over only when SPA proves out. |
| Phase 8 is too big to PR in one shot | 8 | Pre-split into 8a–8e sub-PRs (each independently shippable). |
| Coolify auto-deploys to prod before migrations apply | all | Migrations designed additive-only; PR descriptions include rollback commands. |
| ast-grep rules over-match real code | 1, 2, 8, 12 | Every rule has a paired fixture-test asserting it triggers on intentional violation AND does NOT trigger on real tree. |
| Phase 11 iOS share extension blocked by App Store review | 11 | Submit early; PWA covers Android in parallel; web "save URL" form always available as fallback. |

# Done When (overall)

- All 12 phases' acceptance criteria pass.
- `git status` clean.
- `https://byoa.stussysenik.com` shows ~3,171 cards in feed, fully enriched.
- README.md is portfolio-grade; 12 ADRs present; ARCHITECTURE.md present.
- Lighthouse: Performance ≥ 95, Accessibility ≥ 95, Best Practices ≥ 95, PWA ≥ 90.
- iOS share extension live in TestFlight or App Store.
- A short PROGRESS.md entry summarizing the full delta (60 → ~3,171 cards; coupled → decoupled; pgvector → pgvector+timescaledb; etc.).
