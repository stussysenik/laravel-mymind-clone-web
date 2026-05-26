# Spec: Laravel Inertia Frontend Cutover

## Architecture

After cutover, the request flow becomes:

```
Browser → Nginx → PHP-FPM → Laravel Controller → Inertia::render()
                                                      ↓
                                              React page component
                                              (receives data as props)
```

Mutations (archive, delete, create) after page load:

```
React component → Axios → Laravel API route (/api/*) → Sanctum auth → Controller → Response
```

## Route Mapping

| Redwood Route | Inertia Route | Laravel Controller | Inertia Page |
|--------------|---------------|-------------------|--------------|
| `/` | `/feed` | `CardController@index` | `Feed/Index.tsx` ✅ has content |
| `/spaces` | `/spaces` | `SpaceController@index` | `Spaces/Index.tsx` ✅ has content |
| `/spaces/{id}` | `/spaces/{space}` | `SpaceController@show` | `Spaces/Show.tsx` ✅ has content |
| `/graph` | `/graph` | `GraphController@index` | `Graph.tsx` ❌ stub |
| `/archive` | `/archive` | `CardController@archive` | `Archive.tsx` ❌ stub |
| `/trash` | `/trash` | `CardController@trash` | `Trash.tsx` ❌ stub |
| `/serendipity` | `/serendipity` | `CardController@serendipity` | `Serendipity.tsx` ❌ stub |
| `/settings` | `/settings` | `SettingsController@index` | `Settings.tsx` ❌ stub |
| `/search` | `/search` | `CardController@search` | `Feed/Index.tsx` (reuses feed) |
| `/card/{id}/similar` | `/card/{id}/similar` | `CardController@similar` | `Feed/Similar.tsx` ❌ missing |
| `/editor` | N/A | N/A | N/A (evaluate if needed) |
| `/login` | `/login` | Breeze auth | `Auth/Login.tsx` ✅ full Breeze |
| `/signup` | `/register` | Breeze auth | `Auth/Register.tsx` ✅ full Breeze |
| N/A | `/profile` | `ProfileController@edit` | `Profile/Edit.tsx` ✅ full Breeze |

## Auth Migration

### Current (Redwood + Supabase)
```
Supabase JWT → stored in localStorage
  → decoded in api/src/lib/auth.ts
  → context.currentUser available in resolvers
  → useAuth() hook on frontend
```

### Target (Laravel Session)
```
Laravel Breeze → session cookie
  → auth()->user() in controllers
  → usePage().props.auth.user on frontend
```

### Migration Pattern
Every `useAuth()` call must become `usePage().props.auth.user`:

```tsx
// Before (Redwood)
import { useAuth } from 'src/auth'
const { currentUser } = useAuth()

// After (Inertia)
import { usePage } from '@inertiajs/react'
const user = usePage().props.auth.user
```

## GraphQL Replacement

All data fetching switches from GraphQL to Inertia props + REST API.

### Page-level data (Inertia props)
```tsx
// Laravel controller passes data
return Inertia::render('Feed/Index', [
    'cards' => CardResource::collection($cards),
])

// React page receives as props
export default function FeedIndex({ cards }: { cards: Card[] }) {
    return <CardGridClient cards={cards} />
}
```

### Mutations (REST API)
```tsx
import apiClient from 'src/lib/apiClient'

// Before
const [saveCard] = useMutation(SAVE_CARD_MUTATION)
await saveCard({ variables: { input } })

// After
await apiClient.post('/api/cards', input)
```

## Package Migration

Packages to add to root `package.json`:
- `zustand`, `xstate`, `@xstate/react`, `jotai`
- `class-variance-authority`, `tailwind-merge`
- `three`, `@types/three`, `pixi.js`, `react-force-graph-2d`
- `posthog-js`, `@sentry/react`
- `papaparse`, `react-player`, `rxjs`, `web-haptics`, `effect`
- `@byoa/decision-tree` (workspace reference remains)

All are already in `web/package.json` — they just need promoting to root.

## Files to Port (web/src/ → resources/js/)

### Direct copy (no changes needed)
```
lib/cn.ts              → resources/js/lib/cn.ts
lib/variants.ts        → resources/js/lib/variants.ts
lib/color-utils.ts     → resources/js/lib/color-utils.ts
lib/haptics.ts         → resources/js/lib/haptics.ts
lib/useSwipe.ts        → resources/js/hooks/useSwipe.ts
lib/useMediaQuery.ts   → resources/js/hooks/useMediaQuery.ts
lib/useDebounce.ts     → resources/js/hooks/useDebounce.ts
lib/useShakeDetection.ts → resources/js/hooks/useShakeDetection.ts
lib/graph.ts           → resources/js/lib/graph.ts
lib/graph-worker.ts    → resources/js/lib/graph-worker.ts
lib/stores/            → resources/js/lib/stores/
lib/themes/            → resources/js/lib/themes/
lib/machines/          → resources/js/machines/
lib/atoms/             → resources/js/atoms/
lib/kernel/            → resources/js/lib/kernel/
```

### Rewrite needed (auth/API changes)
```
components/UserMenu/   → usePage().props.auth instead of useAuth()
components/SearchBar/  → Axios calls instead of GraphQL
components/GraphCell/  → data from props instead of useQuery
components/GraphClient/ → remove @redwoodjs/web imports
pages/*                → move content into resources/js/Pages/
lib/supabaseClient.ts  → REMOVE (no longer needed)
lib/realtimeCards.ts   → REMOVE or replace with polling
auth.ts                → REMOVE (replaced by Inertia auth)
```

### Left behind (deleted)
```
api/                   → entire Redwood backend directory
web/src/Routes.tsx     → replaced by routes/web.php
web/src/App.tsx        → replaced by resources/js/app.tsx
web/src/entry.client.tsx → replaced by Inertia entry
web/src/index.html     → replaced by Blade layout
web/src/graphql/       → replaced by API client
```

## Success Criteria

- [ ] `GET /feed` serves real cards via Inertia (not GraphQL)
- [ ] `GET /graph` renders full force-graph with Three.js
- [ ] Login/register works via Laravel Breeze (not Supabase)
- [ ] Archive, delete, restore work via API routes (not GraphQL mutations)
- [ ] All 69 PHPUnit tests still pass
- [ ] `pnpm build` succeeds (zero TS errors)
- [ ] Redwood `api/` and `web/` directories removed
- [ ] `supabaseClient.ts`, `auth.ts`, GraphQL stubs eliminated
- [ ] Docker Compose build succeeds
