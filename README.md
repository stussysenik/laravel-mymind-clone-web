# BYOA — Build Your Own Algorithm

> ## ⚠️ DEPRECATED — not the canonical product
>
> This repo is a **frozen backend experiment** (Laravel 13 + Inertia, self-hosted on Hetzner/Coolify
> at `byoa.stussysenik.com`). Despite the repo name, it is *not* a RedwoodJS app — Redwood and the
> original Next.js era live only in this repo's git history.
>
> **The canonical, actively-developed product is the Next.js app:**
> [`stussysenik/mymind-clone-web`](https://github.com/stussysenik/mymind-clone-web) →
> live at **https://curate-your-own-network.stussysenik.com**
>
> This repo's `openspec/` proposals are **historical** and will not be implemented. Do new work in
> the canonical repo. (Background: this was a heavier-backend exploration; the product line
> deliberately stayed lean on Next.js + Supabase + Vercel.)

> **🚀 Laravel 13 + Inertia.js + React 18 stack, deployed on Hetzner via Coolify.**

A visual knowledge engine for saving, organizing, and rediscovering everything that inspires you. Paste any URL, image, or text — BYOA auto-extracts metadata, generates AI tags, pulls dominant colors, and connects your content through a force-directed knowledge graph. Built for creative professionals who think in images and need to rediscover things months later.

**Stack:** [Laravel 13](https://laravel.com) | [Inertia.js 2](https://inertiajs.com) | React 18 + Vite | PostgreSQL + pgvector | NVIDIA NIM (AI) | UnoCSS + Tailwind | XState v5 | Three.js + Pixi.js | Docker + Coolify + Hetzner

---

## Data backend

Card, search, and graph data is owned by the shared **`mymind-api`** service —
[`github.com/stussysenik/mymind-api`](https://github.com/stussysenik/mymind-api)
(Elysia on Bun + SurrealDB Cloud), the single data source for all five mymind stack
repos. This Laravel app is a **thin client**: it consumes `mymind-api` over that
service's **OpenAPI contract** (`GET /openapi/json`) via a generated PHP client, and
authenticates with a native SurrealDB JWT (`Authorization: Bearer <jwt>`).

The app's own Postgres/pgvector + Eloquent card layer is being retired in favor of
this backend (see the `consume-mymind-api` OpenSpec change). Card data persists only
in `mymind-api`; the app does not function standalone for card data when the backend
is unreachable. Configure the backend with `MYMIND_API_URL`.

---

## ⚡ Engineering Cheatsheet

> Everything you need to operate this project. **Pin this section.**

### 🔐 Coolify (Deployment & Ops)

| Item | Value |
|------|-------|
| **Coolify Dashboard** | `http://178.105.136.131:8000` (Hetzner VPS) |
| **How to access** | SSH into VPS: `ssh -i ~/.ssh/opencode_deploy root@178.105.136.131` |
| **Coolify creds** | Ask @senik for admin email/password |
| **Production site** | `https://byoa.stussysenik.com` |
| **GitHub repo** | `https://github.com/stussysenik/redwood-mymind-clone-web` |
| **Hetzner API token** | Stored in `.env` as `HETZNER_API_TOKEN` |
| **Server SSH** | `ssh root@<hetzner-ip>` |
| **Coolify status on VPS** | `ssh root@<hetzner-ip> "docker ps \| grep coolify"` |
| **Service logs** | Coolify → service → Logs → select `php-fpm` / `nginx` / `queue-worker` |
| **Restart app** | Coolify → service → Restart |
| **Add / change env vars** | Coolify → service → Environment Variables → Save → **Redeploy** |
| **Rollback** | Coolify → service → Deployments → pick version → Rollback |
| **SSH into container** | Coolify → service → Terminal (web shell into running container) |
| **Where Coolify lives** | `/data/coolify/` on Hetzner VPS (managed by `docker compose`) |
| **Coolify restart** | `ssh root@<hetzner-ip> "cd /data/coolify && docker compose restart"` |

### 💻 Local Dev Quickstart

```bash
git clone https://github.com/stussysenik/redwood-mymind-clone-web.git && cd redwood-mymind-clone-web
composer install && pnpm install
cp .env.example .env && php artisan key:generate
docker compose up -d db redis          # Postgres + Redis
php artisan migrate --seed             # seeds test@example.com / password
pnpm dev                               # server :8000 + queue + pail + vite :5173
```

### 🏠 Local Credentials & URLs

| What | Value |
|------|-------|
| **Login** | `test@example.com` / `password` |
| **Feed (main app)** | `http://localhost:8000/feed` |
| **Vite HMR** | `http://localhost:5173` |
| **DB host** | `127.0.0.1:5432` |
| **DB name / user / pass** | `byoa` / `byoa` / `secret` |

### 🧱 Full-Stack Architecture

```
┌──────────────────────────────────────────────┐
│  XState v5     decisions, flows, retry logic │  resources/js/machines/
│  CVA + UnoCSS  typed component variants      │  resources/js/Components/
│  React 18      dumb presentational views     │  resources/js/Components/  Pages/
│  Inertia.js 2  server-driven data bridge     │  app/Http/Controllers/
│  Laravel 13    Eloquent ORM, queues, auth    │  app/Models/  Services/
│  PostgreSQL    pgvector, ts_vector, GIN      │  Docker container
└──────────────────────────────────────────────┘
```

**Data flow:** Controller → Eloquent model → Inertia render → React page → XState machine reads data → CVA-styled components render.

**Component pattern:**
```tsx
// resources/js/Components/cards/CardPreview.tsx
import { cva } from 'class-variance-authority'

const cardStyles = cva('rounded-lg overflow-hidden', {
  variants: {
    type: { social: 'bg-blue-50', image: 'bg-amber-50', note: 'bg-orange-100' },
    size: { grid: 'w-full', list: 'w-full flex', dense: 'w-48' },
  },
})

export function CardPreview({ card, size }: Props) {
  const state = useActor(enrichmentMachine)  // reads enrichment progress
  return <div className={cardStyles({ type: card.type, size })}>...</div>
}
```

### ⌨️ Key Commands

```bash
pnpm dev              # concurrent: artisan serve + queue:listen + pail + vite
pnpm build            # vite production build
pnpm lint             # oxlint (Rust linter)
pnpm lint:fix         # oxlint auto-fix
pnpm typecheck        # tsc --noEmit
pnpm quality          # lint + typecheck + db check
php artisan test      # PHPUnit (Pest)
npx playwright test   # E2E browser tests
./vendor/bin/pint     # PHP formatter
docker compose up -d  # all 7 services
docker compose down   # stop everything
docker compose down -v  # nuke volumes (DB data lost)
```

### 🐳 Docker Compose Services

| Service | Image | Internal Port | Purpose |
|---------|-------|---------------|---------|
| `app` | `docker/php/Dockerfile` (php:8.3-fpm) | `:9000` | Laravel PHP-FPM |
| `web` | nginx:stable-alpine | `:80` → host `:80` | Reverse proxy |
| `node` | `docker/node/Dockerfile` (node:22) | — | pnpm build |
| `db` | pgvector/pgvector:pg17 | `:5432` → host `:5432` | PostgreSQL + pgvector |
| `redis` | redis:7-alpine | `:6379` → host `:6379` | Queue & cache |
| `horizon` | `docker/php/Dockerfile` | — | `php artisan horizon` |
| `scheduler` | `docker/php/Dockerfile` | — | `php artisan schedule:work` |

### 🗂️ Production Dockerfile (single image)

```bash
# Build & run production image locally
docker build -t byoa .
docker run -p 8080:8080 --env-file .env byoa
```

**Inside the container** (via `docker/entrypoint.sh` → `supervisord`):
1. `php-fpm` (FastCGI on :9000)
2. `nginx` (listens :8080, proxies PHP to :9000)
3. `queue-worker` (`php artisan queue:work --sleep=3 --tries=3 --max-time=3600`)

### 🔑 Quick Env Ref (`.env`)

| Var | Dev Value | Prod Source |
|-----|-----------|-------------|
| `APP_KEY` | `base64:K1uRLEw/jICI71qNX...` | Coolify auto-generates |
| `DB_HOST` | `127.0.0.1` | Hetzner PostgreSQL IP |
| `DB_PORT` | `5432` | `5432` |
| `DB_DATABASE` | `byoa` | `byoa` |
| `DB_USERNAME` | `byoa` | Set in Coolify |
| `DB_PASSWORD` | `secret` | Set in Coolify (secret) |
| `REDIS_HOST` | `127.0.0.1` | Redis IP or Docker hostname |
| `REDIS_PORT` | `6379` | `6379` |
| `QUEUE_CONNECTION` | `sync` (dev) | `redis` (prod) |
| `R2_ENDPOINT` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | — | Cloudflare dashboard |
| `R2_BUCKET_NAME` | — | `byoa-exports` |
| `ZHIPU_API_KEY` | see `.env` | Zhipu AI console |
| `EMBEDDING_PROVIDER` | `gemini` | `gemini` |
| `GEMINI_EMBEDDING_MODEL` | `gemini-embedding-2` | — |
| `DSPY_ENABLED` | `true` | `true` / `false` |
| `DSPY_SERVICE_URL` | `http://localhost:7860` | Phoenix sidecar URL |

---

## Verified Truth (2026-06-03)

| Claim | Status | Detail |
|-------|--------|--------|
| Production running | ✅ | `https://byoa.stussysenik.com` — online |
| Auto-deploy on push | ✅ | GitHub webhook (id `635856255`) → Coolify manual endpoint; ping `200`, `main`→deploy verified 2026-06-04 |
| Cards in DB | ✅ | **3,114** total (2,218 active, ~896 archived/trashed) |
| DB type | ✅ | PostgreSQL 16 + pgvector (self-hosted on Hetzner) |
| DB host | `s1w2j8oxy05xdomwpyf8m2oc` | Docker container `pgvector/pgvector:pg16` |
| Server | Hetzner cpx22 | 2 cores, 4GB RAM, 80GB disk, Nuremberg |
| Deployment | Coolify 4.0 | Traefik v3.6 reverse proxy with Let's Encrypt |
| SSH key | `~/.ssh/opencode_deploy` | Key that works on `root@178.105.136.131` |
| Coolify dashboard | `http://178.105.136.131:8000` | Credentials: ask @senik |
| AI (production) | Zhipu GLM + Gemini | NVIDIA NIM not yet configured in production |
| Embeddings | ⚠️ Skipped | `GOOGLE_API_KEY` not set in production env |
| Supabase | Archived | Code kept, not connected in production |

## Table of Contents

### 👤 User-Centric Docs

| Section | Description |
|---------|-------------|
| [Quickstart (User)](#quickstart-user) | Log in, add a card, search, browse |
| [Dashboard & Feed](#dashboard--feed) | Masonry grid, pagination, infinite scroll |
| [Adding Content](#adding-content) | URLs, images, text notes, native share |
| [Card Detail & Actions](#card-detail--actions) | Lightbox, edit, delete, tag management |
| [Search & Semantic Discovery](#search--semantic-discovery) | Keyword + vector search, serendipity mode |
| [Knowledge Graph](#knowledge-graph) | 3D force-directed graph, zoom, pin |
| [Tags & Organization](#tags--organization) | AI auto-tagging, manual tagging, tag filters |
| [Mobile App](#mobile-app) | Expo/React Native PWA features |
| [Keyboard Shortcuts](#keyboard-shortcuts) | Power-user shortcuts reference |

### 🛠 Dev-Centric & Infrastructure Docs

| Section | Description |
|---------|-------------|
| [Tech Stack Deep-Dive](#tech-stack-deep-dive) | Every technology and why |
| [Prerequisites](#prerequisites) | PHP, Node, Docker, pnpm requirements |
| [Local Development](#local-development) | Full local setup from zero to running |
| [Environment Variables](#environment-variables) | All env vars documented |
| [Project Structure](#project-structure) | Directory tree explained |
| [Architecture](#architecture) | Clean Architecture, DOP, FRP, XState |
| [State Management](#state-management) | XState v5 machines, Zustand, Jotai, RxJS |
| [Database & pgvector](#database--pgvector) | Schema, migrations, vector search |
| [AI Enrichment Pipeline](#ai-enrichment-pipeline) | Python DSPy + Elixir/Phoenix sidecar |
| [Docker & Containerization](#docker--containerization) | Services, images, supervisor |
| [Coolify Deployment](#coolify-deployment) | **How to access & manage Coolify** |
| [Hetzner Infrastructure](#hetzner-infrastructure) | Server specs, network, DNS |
| [Testing](#testing) | PHPUnit, Playwright, Cypress, Vitest |
| [Code Quality](#code-quality) | oxlint, oxfmt, TypeScript, Pint |
| [Mobile Development](#mobile-development) | Expo/React Native workflow |
| [Graph Renderers](#graph-renderers) | Canvas, WebGL, Three.js backends |
| [CI/CD & Release](#cicd--release) | GitHub Actions, semantic-release |
| [Contributing](#contributing) | How to contribute, code standards |
| [Troubleshooting](#troubleshooting) | Common issues and fixes |

---

## 👤 User-Centric Docs

### Quickstart (User)

1. Navigate to the deployed URL (or `http://localhost` locally).
2. **Log in** with your credentials.
   - **Local dev seed:** `test@example.com` / `password`
3. You land on the **Feed** — a masonry grid of all your saved cards.
4. Click **+ Add** (FAB) to paste a URL, upload an image, or write a text note.
5. Use the **Search** bar (top) to find cards by keyword or semantic meaning.
6. Switch to the **Graph** tab to explore your knowledge visually.

### Dashboard & Feed

- **Masonry Grid:** Cards flow in a fluid, aspect-ratio-preserving layout.
- **Card Types:** Each card is visually distinct — orange gradient notes, rich image cards, platform-specific embeds (Twitter/X, Instagram, YouTube).
- **Pagination:** Infinite scroll loads batches of 30 cards.
- **Filtering:** Filter by card type (article, image, note, video, product) or by tag.

### Adding Content

| Method | How |
|--------|-----|
| **URL** | Paste any URL — metadata, OG image, and colors are extracted automatically |
| **Image Upload** | Drag & drop or file picker; dominant colors extracted |
| **Text Note** | Quick orange-highlighted note card |
| **Native Share** | iOS/Android share sheet integration (mobile) |

### Card Detail & Actions

- **Click** a card to open the detail modal with full metadata, URL, tags, and description.
- **Image cards** open in a full lightbox with zoom/pan.
- **Edit** title, description, and tags inline.
- **Delete** with confirmation (soft-delete, recoverable).

### Search & Semantic Discovery

- **Keyword Search:** Search titles, descriptions, tags, and source URLs.
- **Semantic Search:** Powered by `pgvector` — find content by meaning, not exact words. Example: "modern architecture" finds cards about buildings, design systems, and urban planning.
- **Serendipity Mode:** Randomly surfaces forgotten cards — like shuffling a deck.

### Knowledge Graph

- **3D Force-Directed Graph:** Cards are nodes, shared tags are edges.
- **Camera Controls:** Orbit, zoom, pan (drag to rotate, scroll to zoom).
- **Z-Stratification:** Cards are layered by type (images higher, notes lower).
- **Click to Focus:** Click a card to center and open its detail.
- **Renderer Selection:** Switch between Canvas (fast), WebGL (balanced), or Three.js (highest quality) renderers.

### Tags & Organization

- **AI Auto-Tagging:** Every new card is classified with 3–5 relevant tags.
- **Manual Tagging:** Add, remove, or edit tags from the card detail modal.
- **Tag Filters:** Click any tag in the sidebar or card to filter the feed.
- **Quality Gate:** Tags are validated — blocked terms filtered, synonyms deduplicated.

### Mobile App

- **Expo (React Native):** Full-featured mobile app for iOS and Android.
- **Features:** Feed browsing, graph view, login, native share capture.
- **Haptics:** Tactile feedback on card interactions and shake-to-shuffle.

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `n` | New card (open add modal) |
| `s` | Focus search bar |
| `g f` | Go to Feed |
| `g g` | Go to Graph |
| `Esc` | Close modal / dismiss |
| `?` | Show shortcuts help |

---

## 🛠 Dev-Centric & Infrastructure Docs

### Tech Stack Deep-Dive

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Backend** | Laravel 13 | Routing, Auth (Sanctum + Breeze), API, Job Queues |
| **Queue** | Laravel Horizon | Redis-backed queue monitoring and management |
| **SSR** | Inertia.js 2 | Server-side rendering with React SPA feel — no GraphQL overhead |
| **Frontend** | React 18 + Vite | Component framework and build tooling |
| **CSS** | UnoCSS + Tailwind + DaisyUI | Atomic CSS pipeline with component primitives |
| **State** | XState v5 + Zustand + Jotai | Formal state machines + atomic stores |
| **Reactive** | RxJS + Effect-TS | Reactive streams and typed effect management |
| **Database** | PostgreSQL 17 + pgvector | Relational + 1536-dim vector embeddings |
| **Cache/Queue** | Redis 7 | Horizon queue backend, cache driver |
| **3D Graph** | Three.js + d3-force-3d + Pixi.js | Pluggable rendering pipeline (3 backends) |
| **AI (local)** | HuggingFace Transformers | Client-side Gemma-4 classification |
| **AI (server)** | DSPy (Python) + Elixir/Phoenix | Dual pathway enrichment pipeline |
| **Storage** | Cloudflare R2 | Export downloads, card file storage |
| **Infra** | Docker Compose + Coolify | Container orchestration and deployment |
| **Hosting** | Hetzner | Dedicated VPS, self-hosted PostgreSQL |
| **Testing** | PHPUnit + Playwright + Cypress + Vitest | Full-stack testing pyramid |
| **Mobile** | Expo SDK 53 + React Native 0.76 | iOS/Android companion app |
| **CI/CD** | GitHub Actions + semantic-release | Automated testing and versioned releases |

### Prerequisites

| Tool | Version | Check |
|------|---------|-------|
| PHP | 8.3+ | `php -v` |
| Node.js | 20.x | `node -v` |
| pnpm | 10.x | `pnpm -v` |
| Docker | 24+ | `docker -v` |
| Docker Compose | v2 | `docker compose version` |
| PostgreSQL | 17 | Requires `pgvector` extension |
| Redis | 7+ | `redis-cli ping` |

### Local Development

```bash
# 1. Clone and enter
git clone <repo-url> byoa && cd byoa

# 2. Install PHP dependencies
composer install

# 3. Install Node dependencies
pnpm install

# 4. Configure environment
cp .env.example .env
php artisan key:generate

# 5. Start Docker services (PostgreSQL + Redis)
docker compose up -d db redis

# 6. Run migrations and seed
php artisan migrate --seed

# 7. Start development server (concurrent: server + queue + logs + vite)
php artisan serve &
php artisan queue:listen --tries=1 &
npm run dev
```

Or use the single command:
```bash
pnpm dev
# Starts: php artisan serve + queue:listen + pail (logs) + vite (hot reload)
```

### Environment Variables

All environment variables are defined in `.env.example`. Key categories:

| Category | Variables |
|----------|-----------|
| **App** | `APP_NAME`, `APP_ENV`, `APP_KEY`, `APP_URL`, `APP_PORT` |
| **Database** | `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` |
| **Redis** | `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` |
| **Queue** | `QUEUE_CONNECTION` (redis) |
| **Storage** | `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` |
| **AI/Embedding** | `ZHIPU_API_KEY`, `EMBEDDING_PROVIDER`, `GEMINI_API_KEY`, `DSPY_ENABLED` |
| **Search APIs** | `BRAVE_API_KEY`, `EXA_API_KEY`, `TAVILY_API_KEY` |

### Project Structure

```
.
├── app/                     # Laravel: Models, Http (Controllers/Middleware), Jobs, Enums
├── bootstrap/               # Laravel bootstrap (app.php)
├── config/                  # Laravel config files
├── database/                # Migrations, seeders, factories
├── docker/                  # Container configs (nginx, php-fpm, supervisor, entrypoint)
├── docs/                    # Project documentation
│   ├── deployment/          # Deployment guides (Railway, Coolify)
│   ├── enrichment/          # Pipeline SQL queries
│   └── superpowers/         # Design plans & specs
├── e2e/                     # Playwright E2E tests
├── mobile/                  # Expo/React Native app
├── mymind_enrichment/       # Elixir/Phoenix enrichment sidecar
├── packages/
│   ├── decision-tree/       # XState feedMachine + Effect-TS effects
│   └── ui/                  # Shared UI components package
├── public/                  # Static assets, built Vite output
├── resources/
│   ├── js/                  # React frontend
│   │   ├── Pages/           # Inertia page components (Feed, Graph, etc.)
│   │   ├── Components/      # Reusable UI components
│   │   ├── Layouts/         # Layout shells
│   │   ├── Stores/          # Zustand/Jotai stores
│   │   ├── Machines/        # XState v5 machines
│   │   └── Lib/             # Utilities, helpers, API client
│   └── views/               # Blade templates (app layout only)
├── routes/                  # web.php, api.php, console.php
├── scripts/                 # Utility scripts
│   ├── enrich/              # Python DSPy enrichment pipeline
│   ├── preflight.py         # Deployment preflight checks
│   └── check-db-default.sh  # Database integrity check
├── storage/                 # Logs, cache, uploads
├── tests/                   # PHPUnit tests (Pest)
├── Dockerfile               # Production multi-stage image
├── docker-compose.yml       # Local Docker Compose (7 services)
├── vite.config.ts           # Vite + Inertia + React config
├── uno.config.ts            # UnoCSS config with Tachyons shortcuts
└── turbo.json               # Turborepo build orchestration
```

### Architecture

BYOA follows **Clean Architecture** with strong separation of concerns:

1. **UI Components** (`resources/js/Pages`, `resources/js/Components`) — Pure presentation. No business logic. Components receive props and dispatch intents.
2. **State Machines** (`resources/js/Machines`, `packages/decision-tree/`) — All complex UI flows (Feed, Graph, Modals, Auth) are formalized as XState v5 machines. States are explicit; impossible transitions are prevented at the type level.
3. **Stores** (`resources/js/Stores/`) — Atomic global state via Zustand and Jotai. No prop drilling.
4. **API Layer** — Inertia.js server-side props for reads; Axios-based mutations for writes.
5. **Backend** — Laravel controllers, resources, and jobs. Card enrichment is dispatched to Horizon queues.

**Key Principles:**
- **Single Responsibility:** If adding a boolean flag to a function, extract instead.
- **Immutability:** State is never mutated in place. Always return new copies.
- **Data-Oriented Programming:** Represent data with generic structures. No hidden state in objects.
- **UI/Logic Segregation:** Components are "dumb" — they render data and fire intents.

### State Management

| Library | Use Case |
|---------|----------|
| **XState v5** | Complex workflows: Feed machine (loading, paginated, filtered, error), Graph machine (camera, selection, focus), Auth machine, Add Card machine |
| **Zustand 5** | Simple global state: theme, UI preferences, toast notifications |
| **Jotai** | Atomic derived state: computed card counts, filter derivations |
| **RxJS** | Event streams: resize events, keyboard shortcuts, scroll position |
| **Effect-TS** | Typed effects: API calls, enrichment pipeline triggering, error recovery |

**XState Machine Location:** `packages/decision-tree/src/feedMachine.ts` is the canonical feed state machine, consumed by both web and mobile.

### Database & pgvector

- **Primary DB:** PostgreSQL 17 with `pgvector` extension for 1536-dimensional embeddings.
- **Migrations:** Standard Laravel migrations in `database/migrations/`.
- **Seeders:** `database/seeders/DatabaseSeeder.php` populates test data.
- **Vector Search:** Semantic search queries use `<=>` (cosine distance) operator on embedding columns.

```sql
-- Example: find similar cards
SELECT *, (1 - cosine_distance(embedding, query_embedding)) AS similarity
FROM cards
ORDER BY embedding <=> query_embedding
LIMIT 20;
```

- **Default dev DB:** `byoa` / `secret` (configured in `docker-compose.yml`).

### AI Architecture (Modular Provider System)

BYOA uses a **pluggable AI provider architecture** (`app/Services/AI/`). All AI calls go through `ProviderRouter` which tries providers in configurable fallback order.

| Task | Primary | Fallback |
|------|---------|----------|
| Classification | **NVIDIA NIM** (`meta/llama-3.1-8b-instruct`) | Zhipu GLM-4 |
| Embeddings | **NVIDIA NIM** (`nvidia/nv-embed-qa-4`) | Google Gemini |

**Adding a new provider:**
1. Implement `App\Contracts\AIProvider` interface
2. Register in `AppServiceProvider`
3. Add to `config/ai.php` fallback chain

**Decision orchestration:** Every complex flow (enrichment, card lifecycle, graph, search, modals) is managed by an **XState v5 state machine** in `resources/js/machines/`. Components only send events — they never own logic.

### Durable Save Flow

Saving is **acknowledge-first**: `POST /api/cards` does no network I/O. `SaveCardAction` persists the card as `processing` and enqueues `EnrichCardJob` (on the `enrichment` queue), then returns immediately — scraping and metadata extraction happen in the job, not the request.

| Property | How |
|----------|-----|
| **Idempotent** | `App\Support\UrlNormalizer` canonicalizes the URL (drop `www`, tracking params, trailing slash, fragment; sort query) → `sha256(user + url)` stored as `idempotency_key`, unique per `(user_id, key)`. Repeat saves return the existing card; concurrent saves are race-safe via a unique-violation catch. |
| **No zombies** | `EnrichCardJob` runs with `$tries=3` + backoff; on permanent failure `failed()` settles the card to its true completeness (`complete`/`incomplete`) so it never stays wedged in `processing`. The `cards:autocomplete` sweep is the last-resort net. |
| **Graduation** | A `Card::booted()` hook fires `App\Events\CardGraduated` on any `processing → complete\|incomplete` transition — one source of truth across the job, `failed()`, and the reconciler. |
| **Real-time feed** | `CardGraduated` broadcasts on the private `user.{id}` channel via **Laravel Reverb**; `Feed/Index.tsx` subscribes (`@laravel/echo-react`) and migrates the card group → wall on receipt. The old 3s poll is demoted to a fallback for when the socket is down. |
| **Offline saves** | A service worker (`public/sw.js`) queues `POST /api/cards` in IndexedDB when offline and replays on reconnect (Background Sync on Chrome/Android; `online`/`visibilitychange` flush on iOS). Replay re-POSTs through the same idempotency guard, so it can't double-save. `AddCardModal` shows a calm "saved offline" state. |

> **Deploy dependencies (see `openspec/changes/make-link-save-durable`):** the real-time hop needs a Reverb server process and the queue needs a `queue:work` worker — both alongside a provisioned Redis. Locally these run via `php artisan reverb:start` + `queue:work` + a brew Redis. The end-to-end browser verification (offline replay, live socket graduation) is the one remaining manual step.

### AI Enrichment Pipeline

BYOA has a **dual-pathway enrichment system** that processes cards asynchronously:

#### Pathway 1: Python DSPy (Railway — Legacy/Backup)

| File | Purpose |
|------|---------|
| `scripts/enrich/worker.py` | Long-running worker; polls weak cards, runs DSPy pipeline |
| `scripts/enrich/pipeline.py` | Title, Description, and Tag DSPy modules |
| `scripts/enrich/gates.py` | 3-band confidence gate: ≥0.9 apply, ≥0.6 review, <0.6 drop |
| `scripts/enrich/classifier.py` | Multi-model classification (Kimi K2.5 → GLM → fallback) |
| `scripts/enrich/quality_gate.ex` | Tag validation: blocked list, synonym dedup, cap at 5 |

#### Pathway 2: Elixir/Phoenix (Primary)

| Module | Purpose |
|--------|---------|
| `mymind_enrichment/lib/mymind_enrichment/pipeline/producer.ex` | Postgres NOTIFY listener; enqueues new cards |
| `mymind_enrichment/lib/mymind_enrichment/pipeline/worker.ex` | Per-card pipeline: fetch → scrape → classify → write (3 retries) |
| `mymind_enrichment/lib/mymind_enrichment/pipeline/classifier.ex` | Multi-model with fallback chain |
| `mymind_enrichment/lib/mymind_enrichment/pipeline/embedder.ex` | Gemini embedding generation (1536-dim) |
| `mymind_enrichment/lib/mymind_enrichment/pipeline/quality_gate.ex` | Validates and filters tags |
| `mymind_enrichment/lib/mymind_enrichment/pipeline/trace.ex` | Persists enrichment traces for debugging |

**Pipeline Flow:**
1. Card saved → Postgres NOTIFY `new_card` → Producer enqueues.
2. ConsumerSupervisor spawns isolated Worker (max 5 concurrent).
3. Worker: fetch card → scrape URL → classify (3-model fallback) → QualityGate → write enriched data.
4. Timeout: 120s per card. Failed cards retried up to 3 times.

### Docker & Containerization

#### Local Development (`docker-compose.yml`)

| Service | Image | Description |
|---------|-------|-------------|
| `app` | `docker/php/Dockerfile` (PHP 8.3-fpm) | Laravel FPM, mounts source |
| `web` | `nginx:stable-alpine` | Reverse proxy → port 80 |
| `node` | `docker/node/Dockerfile` (Node 22) | Vite dev server / builds |
| `db` | `pgvector/pgvector:pg17` | PostgreSQL + pgvector |
| `redis` | `redis:7-alpine` | Queue/cache backend |
| `horizon` | `docker/php/Dockerfile` | `php artisan horizon` |
| `scheduler` | `docker/php/Dockerfile` | `php artisan schedule:work` |

#### Production (`Dockerfile`)

Multi-stage build:
1. **Stage 1 (frontend):** Node 22-slim, pnpm install, Vite build → `public/build/`
2. **Stage 2 (backend):** PHP 8.4-fpm + nginx + supervisor. Composer install, copies frontend build.

**Entrypoint** (`docker/entrypoint.sh`):
- Creates `.env` from environment variables.
- Generates `APP_KEY` if missing.
- Runs `migrate --force --graceful` and `byoa:adapt-production-db`.
- Caches config, routes, views.
- Starts **supervisord** with 3 programs: `php-fpm`, `nginx`, `queue-worker`.

### Coolify Deployment (Hetzner)

BYOA runs on a **Hetzner VPS** managed by **Coolify** — self-hosted PaaS. Coolify handles git-based deploys, SSL (Let's Encrypt), reverse proxy, and env management.

#### Auto-Deploy: how a push to `main` ships (the Vercel-style loop)

Deploys are triggered by a **GitHub webhook → Coolify's manual deploy endpoint**. The byoa app
in Coolify (application id `2`, uuid `jy82miu5jpjwetpclk7gi2et`) uses Coolify's *manual git
webhook* source — **not** a full GitHub App install — so the webhook is registered directly on
the GitHub repo:

| Item | Value |
|------|-------|
| GitHub webhook | repo **Settings → Webhooks** (id `635856255`) |
| Payload URL | `http://178.105.136.131:8000/webhooks/source/github/events/manual` |
| Content type | `application/json` — **required** (Coolify treats any other type as form-urlencoded and fails to parse the push) |
| Events | `push` |
| Secret | the **decrypted** plaintext of `applications.manual_webhook_secret_github` for app id 2 (40-char string). Stored *encrypted* in Coolify's DB — **never commit the value here.** |

Flow: GitHub POSTs the push → Coolify matches the app by `git_repository` + `git_branch=main`,
validates `X-Hub-Signature-256` = `HMAC-SHA256(raw body, secret)`, then queues a Dockerfile
build and swaps the container. Right after a swap, hashed assets may briefly 404 for a few
seconds while the new container warms up — this is normal and self-resolves.

> ⚠️ The webhook secret is the **decrypted** value, not the raw DB column (which is Laravel-
> encrypted ciphertext). Using the ciphertext yields `Invalid signature` on every push.

**Recreate / rotate the webhook** (run from a machine with `gh` authed to the repo):

```bash
# 1. read the DECRYPTED plaintext secret from Coolify.
#    Run via a PHP file inside the container — `tinker --execute` over SSH mangles the
#    backslashes in \App\Models\... and silently returns empty.
ssh -i ~/.ssh/opencode_deploy root@178.105.136.131 'bash -s' <<'SH'
cat > /tmp/gs.php <<'PHP'
<?php echo \App\Models\Application::find(2)->manual_webhook_secret_github;
PHP
docker cp /tmp/gs.php coolify:/tmp/gs.php
docker exec coolify php artisan tinker /tmp/gs.php
docker exec -u root coolify rm -f /tmp/gs.php; rm -f /tmp/gs.php
SH

# 2. (re)create the GitHub webhook with that plaintext secret
gh api -X POST repos/stussysenik/redwood-mymind-clone-web/hooks \
  -f name=web -F active=true -f 'events[]=push' \
  -f 'config[url]=http://178.105.136.131:8000/webhooks/source/github/events/manual' \
  -f 'config[content_type]=json' -f 'config[secret]=<plaintext-secret>'
```

**Verify** auto-deploy after a push:

```bash
# delivery should show status: OK / 200
gh api repos/stussysenik/redwood-mymind-clone-web/hooks/635856255/deliveries

# and a new build appears in Coolify → byoa → Deployments
ssh -i ~/.ssh/opencode_deploy root@178.105.136.131 \
  'PGPASS=$(docker exec coolify-db printenv POSTGRES_PASSWORD); docker exec -e PGPASSWORD="$PGPASS" \
   coolify-db psql -U coolify -d coolify -c "SELECT status, created_at FROM application_deployment_queues ORDER BY created_at DESC LIMIT 3;"'
```

#### First-Time Access

1. **Login:** Browser to `https://coolify.<your-domain>` → admin email/password.
2. **Dashboard layout:** Left sidebar has Projects, Servers, Destinations, Sources.
3. **Your project:** Click the BYOA project → see the service stack, env vars, deployments, logs.

#### Coolify Server (Hetzner VPS)

```bash
# SSH in
ssh root@<hetzner-ip>

# Coolify directory
ls /data/coolify/

# Coolify processes (inside Docker)
docker ps | grep coolify

# Restart Coolify itself
cd /data/coolify && docker compose restart
```

#### Configuring the Service Step-by-Step

**1. Add Git Source** (if not done): Sources → Add → GitHub/GitLab → paste deploy key.

**2. Create/Edit Service:**
- Dockerfile build pack (auto-detected from root `Dockerfile`).
- Build context: project root.

**3. Environment Variables** (copy-paste from `.env.example`, then fill in):

| Env | Where to get it |
|-----|-----------------|
| `APP_KEY` | Coolify auto-generates, or run `php artisan key:generate --show` locally |
| `APP_URL` | `https://<your-production-domain>` |
| `DB_HOST` | Hetzner PostgreSQL IP or internal Docker hostname |
| `DB_PORT` | `5432` |
| `DB_DATABASE` | `byoa` |
| `DB_USERNAME` | `byoa` |
| `DB_PASSWORD` | Set in Coolify as a **secret** |
| `REDIS_HOST` | Redis IP or internal hostname |
| `REDIS_PORT` | `6379` |
| `R2_ACCESS_KEY_ID` | Cloudflare dashboard → R2 → Manage API Tokens |
| `R2_SECRET_ACCESS_KEY` | (secret) |
| `R2_ENDPOINT` | Cloudflare R2 endpoint URL |
| `R2_BUCKET_NAME` | `byoa-exports` |
| `ZHIPU_API_KEY` | Zhipu AI console |
| `GEMINI_API_KEY` | Google AI Studio |
| `DSPY_ENABLED` | `true` or `false` |

**4. Domain:** In the service settings → Domains → add your domain. Coolify provisions SSL automatically.

**5. Deploy:** Click "Deploy" → watch build logs. Migrations run automatically via `docker/entrypoint.sh`.

#### Day-to-Day Operations

| Task | Where |
|------|-------|
| **See app logs** | Service → Logs → select container (`php-fpm`, `nginx`, `queue-worker`) |
| **See deploy logs** | Service → Deployments → click a deploy → View Logs |
| **Add/Edit env vars** | Service → Environment Variables → Save → **must Redeploy** |
| **Restart app** | Service → Restart |
| **Check CPU/RAM** | Service → Metrics tab |
| **SSH into container** | Service → Terminal (web-based shell into running container) |
| **Rollback** | Service → Deployments → click previous deploy → Rollback |
| **Health check** | Service → Health Checks → add `GET /up` |

#### Production Debug Checklist

1. Check Coolify service logs first (90% of issues visible here).
2. SSH into the VPS: `ssh root@<hetzner-ip>`, run `docker ps` to confirm containers are up.
3. SSH into the app container via Coolify Terminal, run `php artisan tinker` to inspect DB.
4. Check Horizon at `https://<domain>/horizon` (auth-protected) for failed queue jobs.
5. Verify DNS: `dig <your-domain>` returns the Hetzner IP.
6. Check Coolify's own proxy: `docker logs coolify-proxy` on the VPS.

### Hetzner Infrastructure

| Component | Spec |
|-----------|------|
| **Provider** | Hetzner Cloud |
| **Server** | Dedicated VPS (CX or CPX series) |
| **OS** | Ubuntu 22.04+ |
| **Coolify** | Installed via one-liner on the server |
| **PostgreSQL** | Self-hosted on Hetzner (or Hetzner Managed DB) with `pgvector` extension |
| **Redis** | Docker container on Hetzner or external Redis |
| **Nginx** | Managed by Coolify (Traefik/Caddy reverse proxy) |
| **SSL** | Auto-provisioned by Coolify via Let's Encrypt |

#### Server Access

```bash
# SSH into the Hetzner server
ssh root@<server-ip>

# Coolify is installed at /data/coolify/
# To check Coolify status:
docker ps | grep coolify
```

#### DNS Configuration

- Point your domain's A record to the Hetzner server IP.
- Coolify handles subdomain routing automatically.

### Testing

| Type | Tool | Command | Location |
|------|------|---------|----------|
| **Unit/Feature** | PHPUnit (Pest) | `php artisan test` | `tests/` |
| **E2E (Browser)** | Playwright | `npx playwright test` | `e2e/` |
| **E2E (Legacy)** | Cypress | `pnpm cypress:run` | `cypress/` |
| **Unit (JS)** | Vitest | `npx vitest` | `*.test.ts` |

**Playwright Configuration:** `playwright.config.ts` — Chromium, headless, with Supabase auth fixtures.

**Key E2E Tests:**
- `add-flow.spec.ts` — Full card creation lifecycle
- `search-bar.spec.ts` — Semantic and keyword search
- `graph.spec.ts` — 3D graph interactions
- `login-form-a11y.spec.ts` — Auth accessibility

### Code Quality

| Tool | Command | Purpose |
|------|---------|---------|
| **oxlint** | `pnpm lint` | Fast Rust-based linter |
| **oxfmt** | `pnpm format` | Fast Rust-based formatter |
| **TypeScript** | `pnpm typecheck` | `tsc --noEmit` strict checking |
| **Pint** | `./vendor/bin/pint` | Laravel PHP code style |
| **Quality (all)** | `pnpm quality` | Lint + typecheck + DB check |

```bash
# Full quality pipeline
pnpm quality

# Individual checks
pnpm lint          # oxlint
pnpm lint:fix      # oxlint auto-fix
pnpm typecheck     # TypeScript
pnpm check-db      # DB integrity
./vendor/bin/pint  # PHP formatting
```

### Mobile Development

The mobile app lives in `mobile/` and is built with Expo + React Native:

```bash
cd mobile
pnpm install

# Start Expo dev server
npx expo start

# Run on iOS simulator
npx expo start --ios

# Run on Android emulator
npx expo start --android
```

**Key Dependencies:** `expo-router` (navigation), `@tanstack/react-query` (data fetching), `react-native-reanimated` (animations), `expo-haptics`, `expo-secure-store`.

### Graph Renderers

BYOA supports 3 pluggable renderer backends for the knowledge graph:

| Renderer | Library | Best For |
|----------|---------|----------|
| **Canvas** | `react-force-graph-2d` | Speed, low-power devices |
| **WebGL** | `Pixi.js v8` | Balanced quality/perf, animations |
| **Three.js** | `three + d3-force-3d + custom GLSL` | Highest quality, custom shaders, 3D clusters |

**Renderer Selection:** Users can switch renderers in the graph toolbar. Default auto-detects device capability.

**Performance Techniques:**
- **Viewport Culling:** Only render visible nodes.
- **LOD (Level of Detail):** Reduce detail at high zoom levels.
- **Web Worker Physics:** d3-force simulation runs off main thread.

### CI/CD & Release

- **CI:** GitHub Actions (`.github/workflows/release.yml`) — runs on push to `main`: typecheck, `vite build`, then `semantic-release`. (Note: this workflow does **not** deploy.)
- **CD:** **Coolify auto-deploys on every push to `main`** via a GitHub webhook → Coolify's manual deploy endpoint (see [Auto-Deploy](#auto-deploy-how-a-push-to-main-ships-the-vercel-style-loop)). Each deploy rebuilds the root `Dockerfile` (Vite `pnpm build` → PHP image) and swaps the container.
- **Releases:** `semantic-release` for versioned changelogs and git tags.

```bash
# Create a release (runs on CI)
pnpm release
```

### Contributing

1. Read `ARCHITECTURE.md` (if exists) and `VISION.md` for design philosophy.
2. Follow the code standards outlined above (oxlint, oxfmt, TypeScript strict, Pint).
3. **No drive-by refactoring** — keep diffs focused and minimal.
4. Run `pnpm quality` before pushing.
5. Tests are required for new features.
6. Use [Conventional Commits](https://www.conventionalcommits.org/) for commit messages.

**Architectural Boundaries:**
- `resources/js/Pages` must NOT be imported inside `resources/js/Components`.
- Business logic stays in XState machines, not in React components.
- API transformations happen in Laravel Resources (`app/Http/Resources/`) or dedicated mapper functions.

### Troubleshooting

#### `virtual:uno.css` resolution errors
1. Ensure `"type": "module"` is set in `package.json`.
2. Verify `UnoCSS()` is correctly initialized in `vite.config.ts`.
3. Fallback to Tailwind utilities while investigating Vite plugin resolution.

#### Docker Compose issues
```bash
# Rebuild all containers
docker compose down -v && docker compose up -d --build

# Check logs for a specific service
docker compose logs app
docker compose logs horizon
```

#### Database connection refused
1. Verify PostgreSQL is running: `docker compose ps db`
2. Check `.env` values match `docker-compose.yml` DB settings.
3. Ensure `pgvector` extension is available.

#### Coolify deployment failing
1. **Check Coolify deployment logs** first — they show the exact build error.
2. Verify all environment variables are set (especially `APP_KEY`).
3. Ensure the Dockerfile builds locally: `docker build -t byoa .`
4. Check database connectivity from the deployed container.
5. Roll back to a known-good deployment if needed.

#### Enrichment pipeline not processing
1. Check Horizon dashboard for failed jobs: `php artisan horizon` (local) or at `/horizon` (prod, auth-protected).
2. Verify AI API keys (`ZHIPU_API_KEY`, `GEMINI_API_KEY`) are valid.
3. Check PostgreSQL NOTIFY is enabled and the Elixir sidecar is running.
4. Inspect enrichment traces: query `enrichment_traces` table.

---

*Private project. Built with precision.*
