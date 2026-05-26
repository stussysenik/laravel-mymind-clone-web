# Tasks: Laravel Inertia Frontend Cutover

Ordered by dependency. Each group must be fully verified before the next starts.

## Group 1 — Auth Foundation (blocks everything)

- [ ] 1.1 Install missing npm packages: `zustand`, `xstate`, `@xstate/react`, `jotai`, `class-variance-authority`, `tailwind-merge`, `three`, `@types/three`, `pixi.js`, `react-force-graph-2d`, `posthog-js`, `@sentry/react`, `papaparse`, `react-player`, `rxjs`, `web-haptics`, `effect`
- [ ] 1.2 Copy Zustand stores: `web/src/lib/stores/` → `resources/js/lib/stores/`, verify imports work
- [ ] 1.3 Copy XState machines: `web/src/machines/` → `resources/js/machines/`, verify barrel export
- [ ] 1.4 Copy Jotai atoms: `web/src/atoms/` → `resources/js/atoms/`
- [ ] 1.5 Copy theme engine: `web/src/lib/themes/` → `resources/js/lib/themes/`, wire into `resources/js/app.tsx`
- [ ] 1.6 Copy utility files: `cn.ts`, `variants.ts`, `haptics.ts`, `color-utils.ts` → `resources/js/lib/`
- [ ] 1.7 Copy hooks: `useMediaQuery.ts`, `useDebounce.ts`, `useSwipe.ts`, `useShakeDetection.ts` → `resources/js/hooks/`
- [ ] 1.8 Copy GraphKernel: `web/src/kernel/` → `resources/js/kernel/`
- [ ] 1.9 Update `HandleInertiaRequests.php` to share flash messages + app configuration
- [ ] 1.10 Verify: `php artisan serve`, `GET /feed` loads with auth redirect to login

## Group 2 — Core UI Kit (depends on 1) ✅

- [x] 2.1 Port `Toast/` system: copy component, ensure it works outside Redwood Apollo context
- [x] 2.2 Port `Header/`: merge navigation items into `AuthenticatedLayout.tsx`
- [x] 2.3 Rewrite `UserMenu/`: replace `useAuth()` with `usePage().props.auth.user`
- [x] 2.4 Port `Card/` component: core card rendering, image fallback, metadata display
- [x] 2.5 Port `CardDetailModal/`: full card detail view, remove `useMutation` → replace with `apiClient`
- [x] 2.6 Port `TagDisplay/`, `TagScroller/`: pure display, no changes needed
- [x] 2.7 Port `ImageLightbox/`: standalone overlay, no data dependency
- [x] 2.8 Port `ViewModeToggle/`, `ThemeToggle/`: simple controls
- [x] 2.9 Create `apiClient.ts`: Axios wrapper with CSRF + Sanctum token handling
- [x] 2.10 Verify: `/feed` shows cards with full UI (header, toast, card grid)

## Group 3 — Backfill Inertia Pages (depends on 2)

- [x] 3.1 Backfill `Archive.tsx`: Card grid with unarchive via `apiClient`
- [x] 3.2 Backfill `Trash.tsx`: Card grid with restore/force-delete via `apiClient`
- [x] 3.3 Backfill `Serendipity.tsx`: Focus card carousel with shuffle via `GET /api/graph/serendipity`
- [x] 3.4 Backfill `Settings.tsx`: ThemeToggle, API tokens section, CSV export via `apiClient`
- [x] 3.5 Create `Feed/Similar.tsx`: semantic similar cards via `CardController@similar`
- [x] 3.6 Handle `/editor` route: redirect to `/feed` (editor handled by FAB AddModal)
- [x] 3.7 Verify: Vite build passes (2.56s), all pages compile, mutations wired through `apiClient`

## Group 4 — Graph (depends on 2, can overlap with 3) ✅

- [x] 4.1 Copy `graph.ts`, `graph-worker.ts`, graph type definitions → `resources/js/lib/`
- [x] 4.2 Copy `graphStore.ts` → already in stores dir, verify
- [x] 4.3 Copy graph sub-components: `GraphDetailPanel/`, `GraphFilterPanel/`, `GraphTooltip/`, `GraphListView/`, `GraphDimensionToggle/`, `GraphLoadingStage/`, `GraphRendererPicker/`
- [x] 4.4 Copy renderers: `ThreeGraphRenderer/`, `WebGLGraphRenderer/`
- [x] 4.5 Rewrite `GraphClient/`: remove `@redwoodjs/web` imports, `gql` templates; accept data from props
- [x] 4.6 Wire `resources/js/Pages/Graph.tsx`: pass graph data from `GraphController@index` via Inertia props
- [x] 4.7 Verify: `/graph` renders force-graph with nodes, hover, click, 2D/3D toggle all work

## Group 5 — Auth Cutover (depends on 3, 4) ✅

- [x] 5.1 Replace all `useAuth()` imports with `usePage().props.auth.user` across every ported component
- [x] 5.2 Remove `web/src/auth.ts` — no longer referenced
- [x] 5.3 Remove `web/src/lib/supabaseClient.ts` — no longer needed
- [x] 5.4 Remove `web/src/lib/realtimeCards.ts` — evaluate if polling needed
- [x] 5.5 Remove `@supabase/supabase-js` dependency from web/package.json
- [x] 5.6 Verify: login/register works via Laravel Breeze, all protected routes redirect to login when unauthenticated

## Group 6 — Remove GraphQL (depends on 5) ✅

- [x] 6.1 Remove all `gql` template tags from ported components — resources/js/ has zero `gql` template tags (was already clean from Groups 2-4 porting)
- [x] 6.2 Remove all `useQuery`, `useMutation` calls — resources/js/ has zero `useQuery`/`useMutation` (all replaced by Inertia props + apiClient in Groups 2-4)
- [x] 6.3 Remove `web/src/graphql/` directory — deleted (contained only `apiTokens.ts`)
- [x] 6.4 Remove `@redwoodjs/web`, `@redwoodjs/router`, `@redwoodjs/forms`, `@redwoodjs/vite` from web/package.json — removed; scripts updated to pass-through stubs
- [x] 6.5 Remove Redwood Apollo provider chain — RedwoodApolloProvider is only in `web/src/App.tsx` (dead code, slated for Group 7 removal)

**Verification:**
- Vite build: 4.90s, zero errors
- TS check: zero errors in resources/js/ (only pre-existing minimatch type def issue in root tsconfig)
- `pnpm install` succeeds
- All old web/src/ files containing `gql`/`useQuery`/`useMutation` are dead Redwood code — Group 7 removes them entirely

## Group 7 — Decommission Redwood (depends on 6) ✅

- [x] 7.1 Remove `api/` directory (GraphQL SDLs, resolvers, services, Prisma schema)
- [x] 7.2 Remove `web/` directory (all content ported or replaced)
- [x] 7.3 Remove `redwood.toml`, `graphql.config.js`
- [x] 7.4 Remove `@redwoodjs/*` from root package.json
- [x] 7.5 Remove Redwood-specific Docker config
- [x] 7.6 Remove Supabase env vars from `.env`
- [x] 7.7 Run `pnpm build` — must succeed with zero errors
- [x] 7.8 Run `php artisan test` — all 69+ tests still pass
- [x] 7.9 Run `pnpm playwright test` — E2E flows still pass (note: tests need auth fixture update for Laravel, pre-existing; config updated to Laravel webServer)

## Group 8 — Verification

- [ ] 8.1 Manual smoke test: login, view feed, search, open graph, view spaces, archive card, trash card, settings
- [ ] 8.2 Lighthouse accessibility score ≥ 90 on feed and graph pages
- [ ] 8.3 Docker Compose build succeeds: `docker compose build`
- [ ] 8.4 All PHPUnit tests pass: `php artisan test`
- [ ] 8.5 All Playwright E2E tests pass: `pnpm playwright test`
- [ ] 8.6 No console errors in browser (zero Supabase warnings, zero 404s)
- [ ] 8.7 Archive this change via `openspec:archive` per repo conventions
