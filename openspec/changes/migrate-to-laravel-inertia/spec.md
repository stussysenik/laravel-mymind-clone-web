# Spec: Migrate RedwoodJS to Laravel + Inertia

## Objective

Migrate BYOA from its current RedwoodJS monorepo (React + GraphQL + Prisma + Node.js API) to a Laravel + Inertia stack (PHP backend, React frontend with server-driven data). The goal is a **stable, minimal-maintenance architecture** that stops requiring periodic framework rewrites.

**Why Laravel/Inertia, not Next.js:**
- Next.js has changed routing 3 times in 4 years — it does not solve "stop rewriting"
- Laravel's core APIs (Eloquent, auth, queues, scheduling) have been stable for a decade
- Inertia lets us keep the React frontend (XState, Effects, UnoCSS, graph viz) while removing GraphQL, resolvers, service layer, codegen, and the PHX sidecar

**Non-goals of Phase 1:**
- SurrealDB migration (deferred to Phase 2 after Laravel is stable)
- Mobile app rewrite in Phase 2 (Phase 1 adds a Laravel JSON API alongside Inertia; mobile adapts from GraphQL to REST)

## Assumptions

1. Production PostgreSQL on Hetzner stays — Laravel connects to the same database
2. Frontend React components (graph viz, theme engine, UI library) move over mostly unchanged
3. XState, Effect-TS, GSAP, Pixi.js, Three.js, UnoCSS all work identically under Inertia
4. The database schema is already well-defined in Prisma — this is the source of truth for migration
5. Supabase Auth gets replaced by Laravel Breeze/Fortify (email/password)
6. The PHX enrichment sidecar gets replaced by Laravel Horizon jobs
7. `mobile/` gets a new data layer (REST API client) but navigation and UI components stay — `packages/`, `scripts/` stay unchanged

## Tech Stack (Target)

| Layer | Before | After |
|---|---|---|
| Framework | RedwoodJS 8.9.0 | Laravel 12.x |
| Backend language | Node.js + TypeScript | PHP 8.3+ |
| Frontend framework | React 18 + Vite | React 18 + Vite (Inertia) |
| API layer | GraphQL (SDL + resolvers + services) | Inertia server-side data passing |
| ORM | Prisma | Eloquent |
| Auth | Supabase Auth | Laravel Breeze/Fortify |
| Database | PostgreSQL + pgvector | PostgreSQL + pgvector |
| Vector search | Pinecone | pgvector (stay — consolidate) |
| Enrichment | Elixir/Phoenix sidecar | Laravel Horizon job queue |
| State machines | XState v5 | XState v5 (frontend, stays) |
| Styling | UnoCSS + Tailwind + DaisyUI | UnoCSS + Tailwind + DaisyUI (stays) |
| Linting/formatting | OXC (oxlint + oxfmt) | OXC (keep for frontend) + Laravel Pint (PHP) |
| Component variants | Manual cx()/clsx() | CVA (class-variance-authority) |
| Package manager | pnpm (dev) / Yarn (Docker) | pnpm (frontend) + Composer (PHP) |
| Deployment | Railway (Docker) | Hetzner + Coolify (Docker Compose) |

## Commands

```bash
# Laravel dev
composer install
php artisan serve
php artisan queue:work  # Horizon jobs

# Frontend dev (Inertia + Vite)
pnpm install
pnpm dev

# Build
pnpm build

# Tests
php artisan test                  # PHPUnit / Pest
pnpm vitest                       # Frontend unit tests
npx playwright test               # E2E (unchanged)

# Database
php artisan migrate
php artisan db:seed

# Quality
./vendor/bin/pint                 # Laravel Pint (PHP formatting)
pnpm lint                         # OXC for frontend
pnpm typecheck                    # TypeScript
```

## Project Structure (Target)

```
byoa/
├── app/
│   ├── Http/
│   │   ├── Controllers/          # Inertia controller actions
│   │   ├── Middleware/            # Auth, rate limiting
│   │   └── Requests/             # Form requests (validation)
│   ├── Models/                   # Eloquent models (Card, Space, User, etc.)
│   ├── Jobs/                     # Horizon jobs (enrichment, classification, scraping)
│   ├── Actions/                  # Single-purpose action classes
│   ├── Services/                 # Business logic (scraping, AI pipeline, search)
│   ├── Console/Commands/         # Artisan commands (cron tasks)
│   └── Providers/                # Service providers
│
├── database/
│   ├── migrations/               # Laravel migrations (mirroring Prisma schema)
│   └── seeders/                  # Database seeders
│
├── resources/js/                 # Inertia React frontend
│   ├── Pages/                    # Page components (one per route)
│   ├── Components/               # Shared React components
│   ├── lib/                      # Shared JS/TS utilities
│   ├── machines/                 # XState machines (unchanged)
│   ├── atoms/                    # Jotai nanostores (unchanged)
│   └── hooks/                    # React hooks (unchanged)
│
├── resources/css/                # UnoCSS + Tailwind entrypoint
│
├── routes/                       # Laravel route definitions
│   ├── web.php                   # Web routes -> Inertia renders
│   └── api.php                   # JSON API routes -> mobile app
│
├── packages/                     # UNCHANGED from current
│   ├── decision-tree/
│   └── ui/
│
├── mobile/                       # ADAPTED — REST data layer replaces GraphQL client
├── scripts/                      # UNCHANGED
├── config/                       # Laravel config
│
├── composer.json
├── pnpm-workspace.yaml
└── Dockerfile
```

## Phase 1 — Scope (Laravel + PostgreSQL, no SurrealDB)

### What gets built

1. **Laravel application scaffold** — auth, routing, Inertia config, Vite integration
2. **Eloquent models** — Card, Space, User, UserPreferences, mirroring current Prisma schema
3. **Database migration** — port Prisma schema to Laravel migrations, migrate production data with zero loss
4. **Auth replacement** — Supabase Auth → Laravel Breeze (email/password), migrate existing users
5. **Inertia controllers** — replace GraphQL queries with Inertia server-side data passing
6. **Horizon job queue** — replace PHX sidecar enrichment with Laravel jobs
7. **Frontend integration** — wire Inertia React pages, keep XState/Zustand/GSAP/UnoCSS intact
8. **Search** — consolidate to pgvector only, drop Pinecone
9. **Deployment** — Docker Compose (php-fpm + nginx + node), kill Railway
10. **Mobile JSON API** — add `routes/api.php` with Laravel JSON resources for mobile endpoints, adapt Expo GraphQL client to REST
11. **CVA adoption** — replace manual cx()/clsx() with CVA (class-variance-authority) for component variants across the frontend

### What gets removed

- RedwoodJS framework and its CLI
- GraphQL (SDL, resolvers, codegen, Apollo cache)
- Prisma ORM
- Supabase Auth + Storage (migrate auth, kill storage references)
- Elixir/Phoenix sidecar
- Pinecone (consolidate to pgvector)
- RxJS (simplify to Zustand subscriptions — your directive)
- Jotai (simplify to Zustand — your directive)
- Yarn from Dockerfile (pnpm + Composer)
- Railway config

### Target Search Architecture

After migration, search consolidates to pgvector-only (Pinecone dropped). The current Search Broker becomes simpler:

1. **Hybrid query** — single PostgreSQL query combining `ts_vector` full-text search on `title` + `content` with `pgvector` cosine distance (`<->`) on `embedding`
2. **Weighted scoring** — `COALESCE(ts_rank(...), 0) * 0.3 + (1 - embedding <-> $input) * 0.7` for combined relevance
3. **No Pinecone** — vector dimension stays 1536, pgvector index type: `ivfflat` or `hnsw` with `vector_cosine_ops`
4. **No separate search broker service** — the routing logic collapses into a single Eloquent scope method

### Target Docker Architecture

```
services:
  app:          # PHP-FPM (Laravel app + Horizon workers)
    build: ./docker/php
    volumes: [.:/var/www]

  web:          # Nginx (serves PHP + static assets)
    image: nginx:alpine
    volumes: [.:/var/www, ./docker/nginx/default.conf:/etc/nginx/conf.d/default.conf]
    ports: [80:80]

  vite:         # Vite dev server / build (pnpm)
    build: ./docker/node
    command: pnpm build
    volumes: [.:/app]

  db:           # PostgreSQL + pgvector
    image: pgvector/pgvector:pg17
```

Single `Dockerfile` for the PHP image (Composer install + Laravel app). Node image handles frontend build via pnpm, output goes to `public/assets/` which Nginx serves. Horizon workers run inside the PHP container via `php artisan horizon`.

### Guardrails (data safety)

1. **Database migration runs a read-only diff first** — compare Prisma schema → Laravel schema before writing
2. **Production data is copied to a staging DB** — migration tested against copy, not live
3. **Rollback plan** — every migration has a `down` method. `php artisan migrate:rollback` must restore the exact prior state
4. **Downtime window** — maintenance page during final cutover, DNS-flip if needed
5. **Auth cutover** — users reset passwords post-migration (or we migrate hashed passwords + rehash)
6. **Parallel run** — old Redwood and new Laravel run side-by-side against the same DB during testing
7. **All enrichment jobs drain first** — let PHX finish all pending jobs before decommissioning

## Code Style (Target)

```php
// Laravel controller — thin, delegates to actions/services
class CardController extends Controller
{
    public function index()
    {
        $cards = Card::query()
            ->with('tags')
            ->where('user_id', auth()->id())
            ->paginate(24);

        return Inertia::render('Feed/Index', [
            'cards' => CardResource::collection($cards),
        ]);
    }
}

// Eloquent model — focused, no business logic
class Card extends Model
{
    use HasFactory;

    protected $casts = [
        'metadata' => 'array',
        'embedding' => 'array',
        'archived_at' => 'datetime',
        'deleted_at' => 'datetime',
    ];

    public function user(): BelongsTo { ... }
    public function spaces(): BelongsToMany { ... }
}
```

React frontend components stay exactly as they are — Inertia is transparent to React.

## Testing Strategy

| Layer | Tool | What |
|---|---|---|
| PHP backend | Pest / PHPUnit | Models, Actions, Services, Jobs |
| API responses | Pest + HTTP tests | Inertia response structure, status codes |
| Frontend | Vitest | React components, XState machines (unchanged) |
| E2E | Playwright | Critical user flows (unchanged) |
| Data integrity | Custom script | Row-by-row comparison between old and new DB |

## Execution Sequencing

Tasks are ordered by dependencies. No task starts until its dependencies are verified.

```
Phase 1a — Foundation (parallel-safe)
├── 1. Infra setup          Docker Compose (php-fpm + nginx + node images), CI pipeline
├── 2. Laravel scaffold     composer install, artisan serve, Inertia config, Vite integration
└── 3. Database migration   Prisma schema → Laravel migrations, staging DB copy, dry run
        │
Phase 1b — Core (depends on 1 + 2 + 3)
├── 4. Auth cutover         Laravel Breeze/Fortify, Supabase hash migration, session wiring
├── 5. PHP backend          Eloquent models, controllers, actions, services, Horizon jobs
└── 6. Frontend             Inertia pages, CVA adoption, RxJS→Zustand, Jotai→Zustand
        │
Phase 1c — Integration (depends on 4 + 5 + 6)
├── 7. Search               pgvector consolidation, drop Pinecone, hybrid query scope
├── 8. Mobile JSON API      routes/api.php, Laravel resources, Expo REST client
└── 9. Enrichment           Horizon jobs, Python bridge (Symfony Process), replay/diagnostics
        │
Phase 1d — Validation (depends on 7 + 8 + 9)
├── 10. Parallel run        Old Redwood + new Laravel side-by-side, same DB
├── 11. E2E + data integrity Playwright, mobile smoke tests, row-by-row comparison
└── 12. Cutover             Drain PHX jobs, DNS switch, decommission Railway
```

## Success Criteria

- [ ] All existing cards, spaces, and user data survive migration (count match, sampled content verified)
- [ ] Auth works for all existing users (password reset or seamless rehash)
- [ ] Core flows work: save URL, view feed, search, graph, archive, trash
- [ ] Enrichment jobs run via Horizon, not PHX
- [ ] GraphQL is entirely removed from the codebase
- [ ] Frontend builds with zero TypeScript errors
- [ ] Mobile app works against Laravel JSON API (feed, graph, settings — all existing features intact)
- [ ] E2E tests pass
- [ ] Docker Compose build succeeds, health check passes on deploy

## Boundaries

- **Always:** Test every migration against a copy before production, keep rollback scripts, document every schema change
- **Ask first:** Adding new PHP dependencies, changing the database schema shape, altering auth flow, touching mobile/
- **Never:** Run production migrations without a dry run, delete old data before verifying new data, skip E2E tests before deploy

## Resolved Decisions

The following were open questions during the spec draft. They are now resolved:

| # | Question | Decision |
|---|---|---|
| 1 | User password migration | Direct hash migration — Supabase uses bcrypt, Laravel Breeze uses bcrypt. Export `users.password_hash` from Supabase, import to `users.password` in Laravel. Same algorithm, same format — no reset needed. Verify with a known-password test user before cutover. |
| 2 | R2 storage compatibility | Yes — Laravel Flysystem handles S3-compatible storage natively via `league/flysystem-aws-s3-v3`. Configure R2 endpoint + credentials in `config/filesystems.php` as an `s3` disk with the R2 endpoint URL. No custom adapter needed. |
| 3 | pgvector support in Laravel | Use `pgvector/php-pgvector` PDO extension + custom Eloquent cast. No native Laravel support, but a `VectorCast` class extending `CastsAttributes` handles encoding/decoding. Raw `pgvector` operators via `DB::raw()` in scopes. |
| 4 | Mobile app API | Add `routes/api.php` — Laravel JSON REST API dedicated for mobile. Expo switches from GraphQL to REST (keeps navigation/UI intact). Mobile is now Phase 1 scope (data layer rewrite only). |
| 5 | Deployment target | Stay on Hetzner + Coolify. Laravel Forge adds monthly cost and doesn't solve anything Coolify doesn't. Docker Compose (php-fpm + nginx + node) replaces single Dockerfile. |
