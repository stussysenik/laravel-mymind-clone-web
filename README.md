# BYOA — Build Your Own Algorithm

A frozen Laravel client for a visual knowledge engine, kept as a record of the heavier-backend route.

**Reviewed 2026-11-27** · 2026-03-21 → 2026-08-20 · 213 commits

- **What it is** — Laravel 13 and Inertia/React 18 front end that consumes `mymind-api` through its OpenAPI contract.
- **Focus** — Test whether a pgvector-backed, self-hosted stack could serve a URL and image knowledge graph.
- **Learning outcome** — See a thin client authenticate with a SurrealDB JWT while the graph lives in a separate service.
- **Innovation** — Card data was moved out to `mymind-api`; the local Eloquent layer is explicitly retiring, making this an honest architectural dead end.
- **Build** — 152 days, 213 commits

## Screenshots / evidence

![3D graph](verification_graph_3d.png)

Verified graph view from the self-hosted deployment.

## Run

```bash
git clone https://github.com/stussysenik/redwood-mymind-clone-web.git && cd redwood-mymind-clone-web
composer install && pnpm install
cp .env.example .env && php artisan key:generate
docker compose up -d db redis
php artisan migrate --seed
pnpm dev
```

## Details

- Marked DEPRECATED in the source README; the canonical product is the leaner Next.js app at `curate-your-own-network.stussysenik.com`. This instance ran on Hetzner via Coolify.
