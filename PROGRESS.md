# BYOA Progress Log

## 2026-06-04 — Restore per-image card detail + enrichment progress visibility

**Change:** `openspec/changes/restore-card-detail-media-and-progress-visibility` — presentation-only fix for two regressions from the Redwood → Laravel/Inertia port. No backend, schema, or pipeline changes; every signal consumed was already serialized to the client.

**1. Multi-image posts are individually browsable again.**
- Extracted the image-list + video-slide logic into pure, unit-tested helpers: `resources/js/lib/cardImages.ts` → `cardImageList(card)` (ordered, de-duped, original-frame-first) and `isVideoSlide(metadata, index, url)`.
- `CardDetailModal.tsx` now renders a real carousel: `currentImageIndex` (reset on `card.id`, clamped on render), floating prev/next with wraparound, a clickable dots strip (orange-tinted on video slides), `←`/`→` keyboard nav (suppressed while editing a field or while the lightbox is open), and a per-slide "Video (thumbnail)" badge.
- `ImageLightbox.tsx` repaired: it was a dead stub (fixed `current`, no-op prev/next). It now owns an internal index — working prev/next buttons + arrow keys + wraparound, `Esc` closes and reports the last index back so the inline carousel stays in sync.

**2. A still-enriching card no longer reads as an empty, finished card.**
- `CardDetailModal.tsx` derives one `isProcessing` / `isFailed` flag from the shared `getProcessingState(metadata)` + card `status`. Three-state fields: processing+empty → `TagShimmerPlaceholder` and "Fetching description…"; complete/failed+empty → the existing add-tag affordance + "No notes yet."; has-value → unchanged. `failed` is terminal (no fetching copy, no error banner — per the no-error-banner rule). The header shows the active stage via `AnalyzingIndicator showStage`.
- Closed the preview parity gap: `Card.tsx`'s generic branch (website/article cards like theodinproject/plausible) now shows the same `CardProcessingBadge` + tag shimmer as `InstagramCard.tsx`, driven by the same `isCardProcessing` helper — the root of the "progresses differently" defect.

### Files Created/Modified
| File | Status | Description |
|---|---|---|
| `resources/js/lib/cardImages.ts` | New | Pure `cardImageList` + `isVideoSlide` helpers |
| `resources/js/Components/CardDetailModal.tsx` | Modified | Carousel, lightbox wiring, 3-state fields, stage indicator |
| `resources/js/Components/ImageLightbox.tsx` | Modified | Rewritten to own a working internal index |
| `resources/js/Components/Card.tsx` | Modified | Processing badge + tag shimmer parity in the generic branch |
| `e2e/image-lightbox.spec.ts` | Modified | Rewritten for carousel browse + wraparound + Escape |
| `vitest.config.ts`, `resources/js/test/setup.ts` | New | Vite-native unit/RTL runner (none existed before) |
| `resources/js/**/*.test.{ts,tsx}` (cardImages, ImageLightbox, CardDetailModal, Card) | New | 28 unit + RTL tests |
| `package.json` | Modified | Added `test` / `test:watch` scripts + Vitest/RTL/jsdom devDeps |

### Verification
- `npm test` → **28 passing** (4 files). `npm run build` → succeeds. `npx tsc --noEmit` → no new errors in changed files. `oxlint` → clean.
- Pending: live manual pass (task 7.3) and Playwright execution — both need a running dev server + seeded carousel card.

---

## 2026-04-12 — Data Export Builder + Cloudflare R2 Transition

**Feature: Data Export Builder**
- Server-side export system that generates self-contained zip archives.
- **Multi-format Support:** CSV (mymind-compatible), JSON (full fidelity), JSONL (streaming), and Markdown (Obsidian/Notion).
- **Category Toggles:** Selectable data streams (Core, Content, Media, Metadata).
- **Media Bundling:** Server-side fetch and bundling of images and carousels into `media/` folder.
- **Asynchronous Processing:** Background job system with 2-second polling and progress indicator.
- **Cloudflare R2 Integration:** Replaced Supabase Storage with R2 (S3-compatible) for export storage due to usage limits.
- **Signed URLs:** Exports served via 1-hour expiring signed URLs.

### Files Created/Modified
| File | Status | Description |
|---|---|---|
| `api/src/graphql/export.sdl.ts` | New | GraphQL schema for exports |
| `api/src/services/export/export.ts` | New | Orchestrator, serializers, and media downloader |
| `api/src/lib/r2.ts` | New | S3-compatible client for Cloudflare R2 |
| `web/src/components/ExportBuilder/ExportBuilder.tsx` | New | Frontend UI with toggles and progress |
| `web/src/pages/SettingsPage/SettingsPage.tsx` | Modified | Integrated ExportBuilder |
| `api/package.json` | Modified | Added `archiver`, `@aws-sdk/client-s3`, `node-fetch`, `uuid` |
| `scripts/preflight.py` | New | Deployment preflight check (env vars, build, R2 connectivity) |
| `.env.example` | Modified | Documented all required env vars including R2 |

### Bug Fixes (pre-deploy)
- **`r2.ts`:** `uploadToR2` was returning a signed PUT URL — downloads would have failed. Fixed to generate a `GetObjectCommand` signed URL after upload.
- **`r2.ts`:** `getSignedDownloadUrl` was also using `PutObjectCommand`. Fixed to `GetObjectCommand`.
- **`export.ts`:** `node-fetch` v3 ignores `{ timeout }` option (v2 API). Replaced with `{ signal: AbortSignal.timeout(10000) }`.

### Required Railway Env Vars (new)
```
R2_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
R2_ACCESS_KEY_ID=<key>
R2_SECRET_ACCESS_KEY=<secret>
R2_BUCKET_NAME=byoa-exports
```

---

## 2026-05-25 — Laravel Migration (Phase 1d — Validation)

**Phase 1d complete:** Docker Compose, PHPUnit tests, data integrity tooling, cutover commands.
**Results:** 43/70 Feature tests pass (test infrastructure verified, remaining failures are real bugs in Phase 1c code — actions not persisting, response format mismatches, auth isolation).

### Delta — Task Breakdown

#### Task 10 — Parallel Run Infrastructure
| File | Purpose |
|---|---|
| `docker-compose.yml` | 7 services (php-fpm, nginx, node, postgres, redis, horizon, scheduler) |
| `docker/php/Dockerfile` | PHP 8.3-FPM with pdo_pgsql, pcov, Composer |
| `docker/nginx/default.conf` | Production Nginx config |
| `docker/node/Dockerfile` | Node 22 for Vite build |
| `public/build/manifest.json` | Stub for dev/test |

#### Task 11 — E2E + Data Integrity
| File | Purpose |
|---|---|
| `tests/RefreshTestDatabase.php` | Custom SQLite-compatible RefreshDatabase trait (bypasses PG-only migrations) |
| `tests/TestCase.php` | Wired with explicit `refreshDatabase()` call |
| `tests/Pest.php` | Simplified (trait handles DB setup) |
| `database/factories/CardFactory.php` | Card model factory |
| `database/factories/SpaceFactory.php` | Space model factory |
| `database/factories/UserPreferencesFactory.php` | UserPreferences model factory |
| `tests/Feature/Api/CardApiTest.php` | 14 tests (CRUD + search + archive/trash/restore) |
| `tests/Feature/Api/GraphApiTest.php` | 4 tests (nodes, stats, serendipity) |
| `tests/Feature/Api/SpaceApiTest.php` | 7 tests (CRUD + scoping) |
| `tests/Feature/Api/UserApiTest.php` | 3 tests (me, preferences, auth) |
| `tests/Feature/CardControllerTest.php` | 7 tests (feed, archive, trash, serendipity, search) |
| `tests/Feature/SpaceControllerTest.php` | 2 tests (index, show) |
| `tests/Feature/SearchServiceTest.php` | 6 tests (fulltext, type filter, browse, deleted exclusion, empty, similar) |
| `app/Console/Commands/VerifyDataIntegrity.php` | `app:verify-data-integrity` command |
| `playwright.laravel.config.ts` | Separate Playwright config for `php artisan serve` |
| Migration fixes | All 4 PG-specific migrations now guard on driver check |

#### Task 12 — Cutover Tooling
| File | Purpose |
|---|---|
| `app/Console/Commands/DrainPhxEnrichment.php` | `phx:drain` command |
| `PROGRESS.md` | Migration progress tracking |
| `app/Models/Card.php` | Added `HasFactory` trait |
| `app/Models/Space.php` | Added `HasFactory` trait |

### Phase 1a — Foundation
- [x] Docker Compose for Laravel stack (php-fpm + nginx + node + postgres + redis + horizon)
- [x] PHP-FPM Dockerfile with Composer, pcov, pdo_pgsql
- [x] Nginx config for production
- [x] Node/Vite build image for frontend assets
- [x] Stub Vite manifest.json for dev/test

### Phase 1b — Core
- [x] All Eloquent models: Card, Space, User, UserPreferences, ApiToken, EnrichmentReviewItem, EnrichmentBatchStats, GraphCluster, GraphAnnotation
- [x] Model factories: CardFactory, SpaceFactory, UserPreferencesFactory
- [x] Feature tests: CardController, SpaceController, API controllers (Card, Graph, Space, User), SearchService
- [x] Migration driver-guard: all migrations now work on both SQLite and PostgreSQL

### Phase 1c — Integration
- [x] pgvector search stack (embedding column, ivfflat index, stored functions, SearchService, EmbeddingService)
- [x] Mobile JSON API (CardApiController, GraphApiController, SpaceApiController, UserApiController)
- [x] Enrichment bridge (PythonBridge, ScreenshotService, CaptureScreenshotJob, replay/diagnose commands)

### Phase 1d — Validation (current)
- [x] Docker Compose for production Laravel deployment
- [x] PHPUnit Feature tests (43/70 passing — test infrastructure verified)
- [x] Data integrity artisan command (`app:verify-data-integrity`)
- [x] PHX drain command (`phx:drain`)
- [x] Playwright Laravel config (`playwright.laravel.config.ts`)
- [ ] E2E tests updated for Laravel (needs Laravel dev server running)
- [ ] Full cutover to remove Railway config and Redwood Dockerfile

## 2026-04-05 — Shake Toggle, Haptics, Graph Performance, Image Re-extraction

**Streams delivered:** 6 parallel streams, 9 tasks

### Stream 1: Global Shake Detection
- Created `useShakeDetection` hook with DeviceMotionEvent + iOS permission handling
- Wired into AppLayout — shake toggles shuffle modal globally
- Removed duplicate shake logic from ShuffleModal

### Stream 2: Shuffle Modal Mobile Responsive
- Replaced dot indicators with tappable progress bar
- Prev/next buttons go icon-only on small screens (44px touch targets)
- Modal insets tightened for iPhone SE (375px)
- Quick-pick buttons now wrap-safe
- Counter redesigned as prominent `index/total` display

### Stream 3: Haptics Balance
- Slider: debounced `selection` haptic every 80ms during drag
- Quick-pick buttons: `selection` haptic
- Draw cards button: `medium` haptic
- Reshuffle button: `medium` haptic
- Graph node focus: `light` haptic
- Graph node open (double-tap): `medium` haptic

### Stream 4: Image Re-extraction
**Frontend (Card.tsx, InstagramCard.tsx):**
- Expanded to 6-tier image fallback chain:
  1. Primary `imageUrl`
  2. `metadata.images[0]`
  3. `metadata.scrapedImageUrl`
  4. Microlink screenshot (now includes social URLs)
  5. Note card special rendering
  6. Gradient placeholder + silent re-extract trigger
- Removed social URL block from `getFallbackScreenshotUrl`
- InstagramCard triggers re-extract when all carousel images fail

**Backend (reExtractImage mutation):**
- Added `reExtractImage(cardId)` GraphQL mutation with `@requireAuth`
- Strategy 1: Instagram carousel composite via Sharp (1-4 images → grid)
- Strategy 2: Microlink screenshot fallback
- 24-hour rate limit per card
- Uploads composites to Supabase Storage `card-media` bucket

### Stream 5: Graph List View Redesign
- Added `imageUrl` to `GraphListNode` interface
- Thumbnail images with fallback to colored type-initial circles
- Type badge only shown when multiple types present
- Connection count badge per card
- Up to 4 connections shown per card with shared tags and weight
- Removed all per-card orphan messages
- Header shows dynamic stats ("X connected, Y unconnected")
- 2-column grid at `sm:` breakpoint

### Stream 6: Graph Performance
**Viewport culling + LOD (GraphClient.tsx):**
- Zoom tracking via `onZoom` callback
- Node culling: skip rendering when screen position is outside canvas + 60px padding
- Link culling: skip when both endpoints are offscreen + 20px padding
- LOD: hide labels below zoom 1.0, hide initials below zoom 0.5

**Web Worker (graph-worker.ts):**
- D3 force simulation running off main thread
- Posts intermediate tick positions every 10 iterations
- Mobile-aware charge strength, decay rate, and tick count
- Foundation for future custom rendering pipeline

**Playwright POM + Performance Tests:**
- `GraphPage` Page Object Model with FPS measurement, TTI, view switch timing
- 4 performance benchmark tests across all browser configurations
- Targets: TTI < 5s, FPS > 25, view switch < 2s

### Files Changed
| Type | Count |
|---|---|
| New files | 6 |
| Modified files | 10 |
| Lines added | ~435 |
| Lines removed | ~194 |

---

## 2026-04-04 — Spec + Plan for Shake, Haptics, Graph, Images
- Wrote design spec and implementation plan
- Identified 6 independent streams for parallel execution

## 2026-04-03 — Shared Card Mutations, Graph Constants, Cleanup
- Extracted shared `cardMutations` module
- Named graph layout constants
- General codebase cleanup

## 2026-04-02 — Graph TDZ Fix, Layout Collision, Lighthouse
- Fixed `graphData` temporal dead zone crash on Graph page
- Fixed graph layout collision with other elements
- README rebrand to BYOA
- Lighthouse performance optimizations

## 2026-04-01 — BYOA Rebrand + Archive Search Fix
- Rebranded from mymind-clone to BYOA with Diamond icon
- Fixed archive search functionality

## 2026-03-31 — Mobile UX Overhaul
- Haptics system (`src/lib/haptics.ts`)
- Pagination for card feeds
- Accent color system
- Shake gesture for shuffle (initial implementation)

## 2026-03-30 — Typography System
- Typography picker in Settings
- `font-display` / `font-body` migration across all components
- Natural aspect-ratio card images restored
