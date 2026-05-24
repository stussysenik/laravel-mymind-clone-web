# BYOA — Build Your Own Algorithm

> **⚠️ PRE-MIGRATION — This README reflects the current RedwoodJS architecture. See [`openspec/changes/migrate-to-laravel-inertia/spec.md`](openspec/changes/migrate-to-laravel-inertia/spec.md) for the target Laravel + Inertia stack.**

A visual knowledge engine for saving, organizing, and rediscovering everything that inspires you. Paste any URL, image, or text — BYOA auto-extracts metadata, generates AI tags, pulls dominant colors, and connects your content through a force-directed knowledge graph.

Built for creative professionals who think in images and need to rediscover things months later.

**Stack (current):** [RedwoodJS](https://redwoodjs.com) | React 18 + Vite | GraphQL | Prisma | Supabase Auth | PostgreSQL + pgvector | Pinecone | UnoCSS + Tailwind + DaisyUI | TypeScript | XState v5 (8 machines) + Effect-TS | Zustand + Jotai + RxJS | GSAP | Pixi.js + Three.js | ReScript | OXC + Turbo | CVA | pnpm + Bun | Expo (mobile) | Cloudflare R2 | Cypress

---

## Features

### Core

- **Smart Save** — Paste any URL and BYOA extracts the title, images, dominant colors, and metadata. Native extractors for Twitter/X, Instagram (with carousel compositing), YouTube, Reddit, Letterboxd, IMDb, Goodreads, Amazon, Spotify, TikTok, GitHub, Wikipedia, Mastodon, and StoryGraph.
- **AI Classification** — Every card is auto-tagged and classified into one of 10 types (article, image, note, product, book, video, audio, social, movie, website) via a GLM + DSPy + embeddings pipeline.
- **Semantic Search** — Hybrid search combining full-text keyword matching with Pinecone vector embeddings (1536-dim pgvector). Find content by meaning, not just words.
- **Card Lifecycle** — Default, Archive, Trash states with soft-delete timestamps. Bulk restore and permanent delete. Search works across all states.
- **Schema Hardening** — Production-ready database schema with verified `tag_confidence` and `tags_edited_at` columns, ensuring enrichment metadata is preserved during pipeline runs.


### Visualization

- **Visual Feed** — Masonry grid preserving original aspect ratios. Three view modes: grid, list, and dense.
- **Knowledge Graph** — Force-directed graph reveals connections between cards through shared tags. Features focus mode, detail panel, list view with thumbnails and connection badges, viewport culling, Level of Detail rendering, and Web Worker physics simulation for smooth performance at 1000+ nodes.
- **Serendipity** — Shake-to-shuffle gesture (DeviceMotionEvent with iOS permission handling) for rediscovering forgotten content.

### Design System

- **9 Theme Skins** — BYOA (default), Brutalist, Glassmorphism, Muji, NASA, Neubrutalism, Nord, Retro Terminal, and more.
- **Typography Picker** — 3 font pairings (display + body) with self-hosted font files and CSS custom property system.
- **8 Accent Colors** — Riso Orange, Ocean Blue, Emerald, Violet, Pink, Amber, Sky, and Black with computed hover/surface variants.

### Mobile

- **Haptic Feedback** — Light, medium, heavy, and selection haptics on all interactions via Web Haptics API.
- **Native Gestures** — Shake-to-shuffle, swipe navigation, 44px touch targets throughout.
- **Bottom Navigation + FAB** — Mobile-first layout with floating add button and responsive modals.

### Resilience

- **6-Tier Image Fallback** — Primary image -> metadata images -> scraped image -> Microlink screenshot -> note rendering -> gradient placeholder with silent re-extraction trigger.
- **Zero Noise** — No error banners, no flashing loading states. Infrastructure is invisible — users only see their content.

---

## Architecture (Current — RedwoodJS)

```
byoa/
├── api/                        # GraphQL API (Node.js + Prisma)
│   ├── src/
│   │   ├── services/           # Card CRUD, search, enrichment, spaces
│   │   ├── graphql/            # SDL schema definitions (cards, search, spaces, etc.)
│   │   ├── functions/          # Serverless functions (capture, imageProxy)
│   │   └── lib/
│   │       ├── ai/             # Classification, embeddings, DSPy, color extraction
│   │       ├── scraper/        # Platform-specific URL extractors + carousel compositing
│   │       ├── pinecone.ts     # Vector database integration
│   │       ├── searchBroker.ts # Intelligent routing: full-text vs semantic search
│   │       ├── enrichmentDispatcher.ts  # Sidecar dispatch for PHX enrichment
│   │       ├── r2.ts           # Cloudflare R2 file storage
│   │       ├── semantic.ts     # Tag normalization
│   │       └── auth.ts         # Supabase auth adapter
│   └── db/
│       └── schema.prisma       # Card + Space models with pgvector (1536d)
│
├── web/                        # React Frontend (Vite + UnoCSS + Tailwind)
│   ├── src/
│   │   ├── pages/              # 15 route pages (Home, Graph, Spaces, Settings, etc.)
│   │   ├── components/         # 50+ components (Cards, Cells, Graph, Modals)
│   │   ├── layouts/            # AppLayout (nav + FAB) and AuthLayout
│   │   ├── machines/           # 8 XState v5 machines (feed, graph, card ops, modal, etc.)
│   │   ├── atoms/              # Jotai nanostores for app/graph state
│   │   ├── kernel/             # ReScript GraphKernel (canvas rendering)
│   │   ├── lib/
│   │   │   ├── stores/         # Zustand UI store (selectedCard, hiddenCards, optimistic)
│   │   │   ├── theme/          # Theme provider + 9 skin definitions
│   │   │   ├── themes/         # Theme pack definitions + DaisyUI bridge
│   │   │   ├── local-ai/       # Hugging Face client-side inference
│   │   │   ├── motion/         # GSAP motion primitives
│   │   │   ├── capacitor/      # Capacitor bridge utilities
│   │   │   ├── webgpu/         # WebGPU utilities
│   │   │   ├── haptics.ts      # Web Haptics API wrapper
│   │   │   ├── graph-worker.ts # Web Worker for D3 force simulation
│   │   │   ├── imageProxy.ts   # Image resolution + 6-tier fallback chain
│   │   │   ├── eventStream.ts  # RxJS reactive event bus
│   │   │   ├── cardMutations.ts # Optimistic mutation helpers
│   │   │   ├── realtimeCards.ts # Supabase realtime card update hook
│   │   │   └── animation-rhythms.css  # GPU-bound dual-rhythm animation system
│   │   └── hooks/              # useShakeDetection, useFeedMachine, useSwipe, etc.
│   └── public/                 # Static assets + self-hosted fonts
│
├── mobile/                     # Expo React Native app (iOS + Android)
│   ├── app/                    # Expo Router tabs: feed, graph, settings
│   ├── lib/                    # authMachine, graphql client
│   └── contexts/               # AuthContext
│
├── packages/
│   ├── decision-tree/          # Shared workspace: XState v5 + Effect-TS
│   │   └── src/
│   │       ├── feedMachine.ts  # State machine (cards, pagination, realtime)
│   │       ├── effects.ts      # Effect-TS typed async boundaries
│   │       ├── grouping.ts     # Card partitioning logic
│   │       └── types.ts        # Discriminated unions (_tag pattern)
│   │
│   └── ui/                     # Shared design system (@byoa/ui)
│       ├── src/
│       │   ├── components/     # Shared UI primitives
│       │   └── theme.ts        # Theme tokens
│       └── uno.config.ts       # UnoCSS shared config
│
├── mymind_enrichment/          # Elixir/Phoenix enrichment service (OTP-supervised)
│
├── scripts/                    # Automation and migration scripts
└── tasks/                      # Ad-hoc task definitions
```

### Data Flow

```
User interaction -> React component -> GraphQL mutation/query
  -> RedwoodJS resolver -> Service logic -> Prisma ORM
  -> PostgreSQL (Supabase) -> Response -> UI update

New-card enrichment path:
  Redwood saveCard/createCard -> enqueue to Phoenix sidecar (preferred)
    -> OTP-supervised enrichment worker -> card metadata/title/tag updates
    -> replay + diagnostics available per card

Fallback path:
  if sidecar dispatch fails, Redwood runs the legacy local enrichment path
```

### Key Patterns

- **RedwoodJS Cells** — Loading, Empty, Error, and Success states co-located with GraphQL queries
- **XState v5 + Effect-TS** — Feed machine orchestration via `@byoa/decision-tree` shared workspace package. State machines model card fetching, pagination, mutations, and real-time updates with typed discriminated unions. Effect-TS provides typed async boundaries with retry policies and DI.
- **Zustand UI Store** — Lightweight reactive state for UI concerns (selectedCard, hiddenCardIds, optimistic cards, live enrichment). Individual selectors prevent full-store re-renders.
- **RxJS Event Bus** — Typed reactive streams (`eventStream.ts`) replace DOM CustomEvent dispatch. Pre-composed streams with `debounceTime`, `distinctUntilChanged`, and `shareReplay`. `anyCardMutation$` merges saved/updated/changed card events into a single stream.
- **GPU-Bound Animation System** — Dual-rhythm architecture: Rhythm-A (Main Wait — ghost breathing/shimmer during data loads) + Rhythm-B (Stepping RT — micro-interaction pulses during real-time processing). All animations use compositor-only properties (`transform` + `opacity`) with `will-change` hints and `contain` isolation for 60fps on mobile.
- **Cold Start Optimization** — `requestIdleCallback` preloads frequently-used card renderers (Twitter, YouTube, Amazon, Goodreads) on first idle. `IntersectionObserver` prefetches renderers 200px before cards enter viewport. Priority cards above-fold render synchronously.
- **Ghost Loading** — Zero-CLS skeleton placeholders match exact card dimensions. Ghost dissolve → content reveal transitions prevent layout shift during data arrival.
- **Optimistic mutations** — `makeOptimisticCardAction` helper for instant UI feedback
- **Platform-specific renderers** — Lazy-loaded card components for each content type
- **Search broker** — Intelligent routing between full-text and semantic search based on query analysis
- **Canonical card text** — `title` is the single-line display label and `metadata.scrapedDescription` is the primary source description. AI summaries are enrichment provenance, not the default visible description for the knowledge graph.
- **Sidecar-first enrichment** — unstable scrape/classify/title work should run in Phoenix first. The sidecar persists an `enrichmentTrace` in card metadata and exposes replay/diagnostics endpoints so failed or odd decisions can be inspected after the fact.
- **Provenance-first enrichment** — cards now carry machine-readable enrichment provenance: dispatch route, per-stage trace events, classification model attempts, tag recovery diagnostics, lifecycle attempts, contract snapshots, and attention events. Fallback and recovery are visible states, not silent behavior.
- **Operational feedback loop** — degraded runs can emit attention notifications and bounded auto-retries so timeout/fallback cards become diagnosable incidents instead of silent regressions.
- **State direction** — UI-level state lives in a Zustand store (`uiStore.ts`) with atomic selectors for zero re-render spill. XState v5 handles data/network orchestration. DOM events bridge to type-safe RxJS streams for cross-component communication.

### Knowledge Integrity

BYOA is a knowledge project first. Visible card text has to stay deterministic and contamination-resistant:

- **Title** is a one-line label shared by grid, list, graph, and detail surfaces.
- **Description** comes from source extraction first (`scrapedDescription` or extracted body text), not from a secondary AI rewrite.
- **Tags** are generated metadata and can be regenerated; they are not the canonical memory of the card.
- **UI surfaces** should resolve visible text from the same shared contract so preview and detail never drift.

### Current Tooling

| Tool | Role | Notes |
|---|---|---|
| **pnpm** | Package manager | Dev workflows, workspace management |
| **Bun** | Dev script runner | Used in `web/package.json` dev scripts |
| **Yarn 4.6.0** | Production build | Dockerfile uses Yarn (corepack) |
| **Turbo** | Build orchestration | Parallel lint + typecheck across workspaces |
| **OXC** | Linting + formatting | `oxlint` + `oxfmt` — fast Rust-based tooling |
| **Vite** | Frontend bundler | Via `@redwoodjs/vite` + UnoCSS plugin |
| **UnoCSS** | Atomic CSS engine | On-demand utility generation, presets |
| **Tailwind CSS 3** | Utility CSS framework | Via DaisyUI + UnoCSS Tailwind preset |
| **DaisyUI 5** | Tailwind component library | Theme bridge with CSS vars |
| **XState v5** | State machines | 8 machines in `web/src/machines/` + feedMachine in shared package |
| **Effect-TS** | Typed async, retry, DI | Shared via `@byoa/decision-tree` |
| **Zustand** | UI state store | Atomic selectors for zero re-render spill |
| **Jotai** | Atomic state | Nanostore pattern in `web/src/atoms/` |
| **RxJS** | Event bus | Cross-component pub/sub with debounce |
| **GSAP** | Animations | Motion primitives in `web/src/lib/motion/` |
| **ReScript** | Graph kernel | `web/src/kernel/GraphKernel.res` (compiled to JS) |
| **CVA** | Component variants | `class-variance-authority` — replaces manual cx()/clsx() |
| **Expo** | Mobile app | React Native for iOS/Android in `mobile/` |
| **Cloudflare R2** | File storage | S3-compatible — card images, exports, backups |
| **Cypress** | E2E testing | Secondary test suite in `cypress/` |

---

## Getting Started (Current — RedwoodJS)

### Prerequisites

- Node.js 20.20.1 (see `.node-version`)
- pnpm 9.x
- PostgreSQL (self-hosted on [Hetzner](https://hetzner.cloud))
- Pinecone account (for vector search)

### Setup

```bash
# Clone
git clone https://github.com/stussysenik/redwood-mymind-clone-web.git
cd redwood-mymind-clone-web

# Install dependencies
pnpm install

# Environment variables
cp .env.example .env
# Fill in Supabase, Pinecone, Sentry, PostHog credentials

# Generate Prisma client
pnpm rw prisma generate

# Run database migrations
pnpm rw prisma migrate dev

# Start development server
pnpm rw dev
```

Web: `http://localhost:8910` | API: `http://localhost:8911`

### Prerequisites (Target — Laravel + Inertia)

See the [migration spec](openspec/changes/migrate-to-laravel-inertia/spec.md) for the full target stack. High-level:

- PHP 8.3+
- Composer
- Node.js 20.x + pnpm
- PostgreSQL + pgvector
- Docker + Docker Compose (for production)

### Setup (Target)

```bash
# Laravel backend
composer install
cp .env.example .env    # Fill in DB, R2, Sentry, PostHog
php artisan key:generate
php artisan migrate
php artisan db:seed

# Frontend
pnpm install
pnpm dev                # Vite dev server (Inertia)

# Enrichment workers
php artisan horizon

# Production
docker compose up -d
```

### Environment Variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | Supabase PostgreSQL connection (pooled) |
| `DIRECT_DATABASE_URL` | Yes | Supabase PostgreSQL direct connection |
| `REDWOOD_ENV_SUPABASE_URL` | Yes | Supabase project URL |
| `REDWOOD_ENV_SUPABASE_ANON_KEY` | Yes | Supabase public key |
| `PINECONE_API_KEY` | Yes | Pinecone vector DB key |
| `REDWOOD_ENV_SENTRY_DSN` | No | Sentry error tracking |
| `REDWOOD_ENV_POSTHOG_KEY` | No | PostHog analytics |
| `NIM_API_KEY` | No | NVIDIA NIM API key used by sidecar and local fallback classification |
| `NIM_CLASSIFICATION_MODEL` | No | Current NIM chat model id for classification, default `deepseek-ai/deepseek-v3.2` |
| `ENRICHMENT_SERVICE_URL` | No | Phoenix sidecar base URL for background enrichment dispatch |
| `ENRICHMENT_SERVICE_TIMEOUT_MS` | No | Timeout for sidecar enqueue requests |
| `ENRICHMENT_API_TOKEN` | No | Shared secret sent as `x-enrichment-token` to sidecar enqueue/replay/diagnostics endpoints |
| `ENRICHMENT_AUTO_RETRY_LIMIT` | No | Maximum automatic replay attempts for retryable failures or degraded fallback outputs, default `2` |
| `ENRICHMENT_AUTO_RETRY_DELAY_MS` | No | Base delay before an automatic replay is enqueued, default `15000` |
| `ENRICHMENT_ALERT_WEBHOOK_URL` | No | Optional webhook that receives structured enrichment attention events |

---

## Development

### Current (RedwoodJS)

```bash
pnpm rw dev              # Start dev server (web + api)
pnpm rw build            # Production build
pnpm rw type-check       # TypeScript verification
pnpm rw test             # Unit tests (Vitest)
pnpm rw storybook        # Component playground
pnpm rw generate cell X  # Scaffold a new Cell
pnpm rw generate page X  # Scaffold a new Page
pnpm rw prisma studio    # Database browser
pnpm lint                # OXC lint (oxlint)
pnpm format              # OXC format (oxfmt)
pnpm quality             # Turbo parallel lint + typecheck
```

### Target (Laravel + Inertia)

```bash
php artisan serve        # Laravel dev server
pnpm dev                 # Vite dev (Inertia HMR)
pnpm build               # Production frontend build
php artisan horizon      # Start enrichment workers
php artisan test         # PHPUnit / Pest
php artisan migrate      # Run migrations
php artisan db:seed      # Seed database
./vendor/bin/pint        # PHP formatting (Laravel Pint)
pnpm lint                # OXC for frontend
pnpm typecheck           # TypeScript verification
```

---

## Database

Two core models in PostgreSQL with pgvector extension:

**Card** — UUID, type (10 variants), title, content, URL, imageUrl, 1536-dim vector embedding, JSON metadata, string[] tags, createdAt, updatedAt, deletedAt, archivedAt. GIN indexes on tags and metadata.

**Space** — UUID, name, optional query filter, isSmart boolean for auto-collections.

---

## Deployment

BYOA is self-hosted on [Hetzner](https://hetzner.cloud) (cpx22, 4GB RAM, Nuremberg). The Docker container runs on the Coolify-managed Docker network with Traefik labels for TLS and routing.

| Service | URL |
|---|---|
| **Production** | [byoa.stussysenik.com](https://byoa.stussysenik.com) |
| **PostgreSQL** | Self-hosted via Supabase/Postgres with pgvector |

### Source of Truth
The Prisma schema references `env("DATABASE_URL")`. This variable must be set in the server's `.env` file (for local dev) or in the Docker environment (for production). The production `.env` is at `/app/byoa/.env` on the Hetzner server and is mounted via `--env-file` at container start.

### Deploy Workflow

> **Note:** Currently deployed on [Railway](https://railway.app) via Dockerfile. Hetzner/Coolify deployment is documented below for historical reference.

```bash
# Railway deploy (current):
git push              # Railway auto-builds from Dockerfile

# Hetzner/Coolify deploy (historical):
docker build -t byoa-app:latest .
docker run -d \
  --name byoa-app \
  --env-file /app/byoa/.env \
  -p 8910:8910 -p 8911:8911 \
  --restart unless-stopped \
  --network coolify \
  --label 'traefik.enable=true' \
  --label 'traefik.http.routers.byoa.rule=Host(`byoa.stussysenik.com`)' \
  byoa-app:latest
```

### Safe Automated Migrations
The deployment pipeline uses `yarn rw prisma migrate deploy` within the `docker-entrypoint.sh`. This ensures:
- **Zero-downtime Schema Updates:** New migrations are applied automatically on every deploy.
- **Data Integrity:** Unlike `migrate dev`, it **never** resets or drops existing tables, making it safe for production databases shared across multiple services.

### Adding SSH Access
To gain SSH access to the Hetzner server if locked out:
1. Add your SSH key to Hetzner Cloud: `hcloud ssh-key create --name deploy --public-key-from-file ~/.ssh/id_ed25519.pub`
2. Enable rescue mode: `hcloud server enable-rescue --ssh-keys deploy <server-id>`
3. Reboot: `hcloud server reboot <server-id>`
4. SSH in as root, mount the disk (`mount /dev/sda1 /mnt`), add your pubkey to `/mnt/root/.ssh/authorized_keys`
5. Disable rescue and reboot back to normal


---

## Testing

### Current (RedwoodJS)

```bash
pnpm rw test                    # Unit tests (Vitest)
npx playwright test             # E2E tests (primary)
npx playwright test --project mobile-safari  # Mobile-specific
npx cypress run                 # E2E tests (secondary)
```

### Target (Laravel + Inertia)

```bash
php artisan test                # PHPUnit / Pest (backend)
pnpm vitest                     # Frontend unit tests
npx playwright test             # E2E (unchanged)
./vendor/bin/pint               # Laravel Pint (PHP formatting)
```

Playwright E2E covers mobile Safari/Chrome and desktop Safari/Chrome with graph performance benchmarks (FPS, TTI, view switching).

### Quality

```bash
pnpm lint                # OXC lint
pnpm format              # OXC format
pnpm quality             # Turbo: parallel lint + typecheck across all packages
```

---

## Documentation

| Document | Description |
|---|---|
| [VISION.md](VISION.md) | Design philosophy, pillars, target user, and north star metrics |
| [TECHSTACK.md](TECHSTACK.md) | Complete technology inventory with versions and architecture decisions |
| [ROADMAP.md](ROADMAP.md) | Completed milestones (v0.1-v0.5) and planned features through v1.0 |

---

## License

Private project. All rights reserved.
