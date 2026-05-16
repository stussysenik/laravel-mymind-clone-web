# BYOA — Build Your Own Algorithm

A visual knowledge engine for saving, organizing, and rediscovering everything that inspires you. Paste any URL, image, or text — BYOA auto-extracts metadata, generates AI tags, pulls dominant colors, and connects your content through a force-directed knowledge graph.

Built for creative professionals who think in images and need to rediscover things months later.

**Stack:** [RedwoodJS](https://redwoodjs.com) | React | GraphQL | Prisma | Supabase Auth | PostgreSQL (self-hosted) | Pinecone | Tailwind CSS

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

## Architecture

```
byoa/
├── api/                        # GraphQL API (Node.js + Prisma)
│   ├── src/
│   │   ├── services/           # Card CRUD, search, enrichment, spaces
│   │   ├── graphql/            # SDL schema definitions
│   │   └── lib/
│   │       ├── ai/             # Classification, embeddings, DSPy, color extraction
│   │       ├── scraper/        # Platform-specific URL extractors + carousel compositing
│   │       ├── pinecone.ts     # Vector database integration
│   │       ├── semantic.ts     # Tag normalization
│   │       └── auth.ts         # Supabase auth adapter
│   └── db/
│       └── schema.prisma       # Card + Space models with pgvector
│
├── web/                        # React Frontend (Vite + Tailwind)
│   ├── src/
│   │   ├── pages/              # 13 route pages
│   │   ├── components/         # 50+ components (Cards, Cells, Graph, Modals)
│   │   ├── layouts/            # AppLayout (nav + FAB) and AuthLayout
│   │   ├── lib/
│   │   │   ├── theme/          # Theme provider + 9 skin definitions
│   │   │   ├── themes/         # Theme pack definitions + DaisyUI bridge
│   │   │   ├── local-ai/       # Hugging Face client-side inference
│   │   │   ├── haptics.ts      # Web Haptics API wrapper
│   │   │   ├── graph-worker.ts # Web Worker for D3 force simulation
│   │   │   ├── imageProxy.ts   # Image resolution + fallback chain
│   │   │   └── typography.ts   # Font pairing system
│   │   └── hooks/              # useShakeDetection, usePersistedViewMode, useSwipe
│   └── public/                 # Static assets + self-hosted fonts
│
└── mymind_enrichment/          # Elixir/Phoenix enrichment service (OTP-supervised)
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
- **Optimistic mutations** — `makeOptimisticCardAction` helper for instant UI feedback
- **Platform-specific renderers** — Lazy-loaded card components for each content type
- **Search broker** — Intelligent routing between full-text and semantic search based on query analysis
- **Canonical card text** — `title` is the single-line display label and `metadata.scrapedDescription` is the primary source description. AI summaries are enrichment provenance, not the default visible description for the knowledge graph.
- **Sidecar-first enrichment** — unstable scrape/classify/title work should run in Phoenix first. The sidecar persists an `enrichmentTrace` in card metadata and exposes replay/diagnostics endpoints so failed or odd decisions can be inspected after the fact.
- **Provenance-first enrichment** — cards now carry machine-readable enrichment provenance: dispatch route, per-stage trace events, classification model attempts, tag recovery diagnostics, lifecycle attempts, contract snapshots, and attention events. Fallback and recovery are visible states, not silent behavior.
- **Operational feedback loop** — degraded runs can emit attention notifications and bounded auto-retries so timeout/fallback cards become diagnosable incidents instead of silent regressions.
- **State direction** — The frontend should converge on predictable atom/store state instead of incidental local drift. `nanostores` is the preferred direction for shared client state, with `zustand`/`jotai` acceptable only when a narrower fit is justified.

### Knowledge Integrity

BYOA is a knowledge project first. Visible card text has to stay deterministic and contamination-resistant:

- **Title** is a one-line label shared by grid, list, graph, and detail surfaces.
- **Description** comes from source extraction first (`scrapedDescription` or extracted body text), not from a secondary AI rewrite.
- **Tags** are generated metadata and can be regenerated; they are not the canonical memory of the card.
- **UI surfaces** should resolve visible text from the same shared contract so preview and detail never drift.

### Tooling Direction

The current app already runs on Vite. Long-term project defaults should continue moving toward:

- **Bun** for package/runtime workflows where Redwood compatibility allows it.
- **OXC** for fast lint/parse infrastructure as the repo tooling modernizes.
- **Store-first React state** (`nanostores` preferred) for cross-surface card state that needs to stay predictable and testable.

---

## Getting Started

### Prerequisites

- Node.js 20.x
- Yarn 4.6.0
- PostgreSQL (via [Supabase](https://supabase.com))
- Pinecone account (for vector search)

### Setup

```bash
# Clone
git clone https://github.com/stussysenik/redwood-mymind-clone-web.git
cd redwood-mymind-clone-web

# Install dependencies
yarn install

# Environment variables
cp .env.example .env
# Fill in Supabase, Pinecone, Sentry, PostHog credentials

# Generate Prisma client
yarn rw prisma generate

# Run database migrations
yarn rw prisma migrate dev

# Start development server
yarn rw dev
```

Web: `http://localhost:8913` | API: `http://localhost:8912`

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

```bash
yarn rw dev              # Start dev server (web + api)
yarn rw build            # Production build
yarn rw type-check       # TypeScript verification
yarn rw test             # Unit tests (Vitest)
yarn rw storybook        # Component playground
yarn rw generate cell X  # Scaffold a new Cell
yarn rw generate page X  # Scaffold a new Page
yarn rw prisma studio    # Database browser
```

---

## Database

Two core models in PostgreSQL with pgvector extension:

**Card** — UUID, type (10 variants), title, content, URL, imageUrl, 1536-dim vector embedding, JSON metadata, string[] tags, createdAt, updatedAt, deletedAt, archivedAt. GIN indexes on tags and metadata.

**Space** — UUID, name, optional query filter, isSmart boolean for auto-collections.

---

## Deployment

BYOA is self-hosted on [Hetzner](https://hetzner.cloud) (cpx22, 4GB RAM, Nuremberg) via [Coolify](https://coolify.io). The architecture is designed for safe coexistence with other projects on the same VPS.

| Service | URL |
|---|---|
| **Production** | [byoa.stussysenik.com](https://byoa.stussysenik.com) |
| **Coolify Dashboard** | [http://178.105.136.131:8000](http://178.105.136.131:8000) |
| **PostgreSQL** | Self-hosted via Supabase/Postgres with pgvector |

### Safe Automated Migrations
The deployment pipeline uses `yarn rw prisma migrate deploy` within the `docker-entrypoint.sh`. This ensures:
- **Zero-downtime Schema Updates:** New migrations are applied automatically on every deploy.
- **Data Integrity:** Unlike `migrate dev`, it **never** resets or drops existing tables, making it safe for production databases shared across multiple services.
- **Coexistence:** Projects on the same Hetzner node can scale and update their schemas independently without risk of cross-project data loss.

### Deployment Workflow
Coolify handles the build and deployment automatically on push to `main`. The `Dockerfile` and `docker-entrypoint.sh` orchestrate the migration and service startup.


---

## Testing

```bash
yarn rw test                    # Unit tests (Vitest)
npx playwright test             # E2E tests
npx playwright test --project mobile-safari  # Mobile-specific
```

Playwright E2E covers mobile Safari/Chrome and desktop Safari/Chrome with graph performance benchmarks (FPS, TTI, view switching).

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
