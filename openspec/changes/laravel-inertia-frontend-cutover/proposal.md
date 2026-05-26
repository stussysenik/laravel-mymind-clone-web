# Proposal: Laravel Inertia Frontend Cutover

## Why

RedwoodJS serves the frontend today but is being replaced by Laravel. The Laravel backend is fully built (Phases 1a-1d: models, controllers, services, jobs, migrations, tests). But the frontend still routes through Redwood — hitting Redwood's GraphQL layer, using Redwood's auth, and rendering via Redwood's router.

This creates a dead layer: every request goes Redwood → (GraphQL → Prisma → PostgreSQL) instead of the target Laravel → (Eloquent → PostgreSQL). We're maintaining two stacks for no benefit.

The cutover replaces the Redwood frontend serving path with Laravel Inertia. React components, XState machines, Zustand stores, and the graph visualization stack all move unchanged — Inertia is transparent to React.

## What Changes

- All page routes switch from Redwood Router to Laravel Inertia routes
- Auth switches from Supabase JWT (Redwood context) to Laravel session auth (Breeze)
- All GraphQL `useQuery` calls are replaced by Inertia server-side props from Laravel controllers
- All GraphQL `useMutation` calls are replaced by Axios calls to Laravel API routes (`/api/*`)
- The `web/` directory is decommissioned; `resources/js/` becomes the single frontend source
- `api/` (Redwood backend) is removed

## What Stays

- React components (GraphClient, Card, Toast, Header, SearchBar — all 59 component directories)
- XState machines (graphMachine, filterMachine, cardOperationMachine, etc.)
- Zustand stores (appStore, graphStore, uiStore)
- Jotai atoms (graphAtoms, etc.)
- Theme engine (8 theme packs, skins, CSS variable generation)
- Graph visualization stack (Three.js, Pixi.js, force-graph, Web Workers)
- All hooks, utilities, and type definitions

## Phases

1. **Auth Foundation** — Wire session auth, port stores/machines/themes, install packages
2. **Core UI Kit** — Port shared components (Toast, Card, Header, SearchBar, etc.)
3. **Replace GraphQL** — Backfill stub Inertia pages, wire API client for mutations
4. **Graph** — Port the full graph stack (client, renderers, detail panel, filter, tooltip)
5. **Decommission Redwood** — Remove `api/`, `web/`, Supabase, GraphQL, Redwood deps

## Out of Scope

- Database schema changes (Laravel migrations already mirror Prisma)
- Backend architecture (already built in Phases 1a-1d)
- Mobile app rewrite (JSON API already exists at `/api/*`)
- Enrichment pipeline redesign (Horizon jobs already exist)
- Feature additions or UI redesigns
