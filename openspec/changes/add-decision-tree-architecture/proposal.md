## Why

BYOA currently has no central state management layer. The feed (`CardsCell`) mixes data fetching, realtime updates, optimistic mutations, pagination, and rendering into one component. The graph view (`GraphClient`) carries its own ad-hoc state machine via `useState`/`useEffect`. There is no single place where loading/empty/error/success states are modeled as a typed decision tree, and no typed effect boundary between the backend (API calls, enrichment pipeline) and the frontend (React rendering).

This architectural debt surfaces as:
1. **Scattered loading state** — every Cell reimplements Loading/Empty/Failure/Success manually. There is no type-safe guarantee that all states are handled.
2. **No decision tree** — business logic (should we retry enrichment? show the card or a placeholder? auto-group items without previews?) lives in inline `if/else` chains that are invisible to tests and impossible to audit.
3. **No effect tracking** — API calls, enrichment dispatches, and realtime subscriptions are fire-and-forget. There's no typed `Effect` that captures success/failure/defect/interruption — meaning errors are swallowed, retries are ad-hoc, and cancellation is unreliable.
4. **No auto-grouping** — items without visual previews (notes with no image, articles where scraper failed, cards where all 6 image fallback tiers exhausted) are interspersed with visual cards. Users must visually filter non-visual items from their masonry grid. The metadata already knows which items lack a preview — the UI just doesn't use it.
5. **No systematic lazy loading** — card renderers (Twitter, Instagram, YouTube, etc.) and graph backends (Canvas, WebGL, Three) are loaded imperatively, not through a typed lazy boundary with Suspense fallbacks.

This change establishes a **central XState decision tree** as the single source of truth for card feed state, a **typed Effect-TS boundary** for all async operations, a **preview-aware grouping layer** that partitions items by visual availability, and a **lazy loading infrastructure** with Suspense boundaries.

## What Changes

### Added — `packages/decision-tree/` core types package

New workspace package with strict discriminated unions mirroring ReScript's exhaustive variant types. Every union has a `_tag` discriminant so TypeScript's `switch` is provably exhaustive.

- **`PreviewInfo`** — `{ _tag: "HasPreview"; url: string } | { _tag: "NoPreview" } | { _tag: "PreviewLoading" } | { _tag: "PreviewFailed"; errors: string[] }`
- **`LoadingState<A, E>`** — `{ _tag: "Idle" } | { _tag: "Loading" } | { _tag: "Success"; value: A } | { _tag: "Failure"; error: E }`
- **`GroupedCards`** — `{ visualCards: Group; nonVisualCards: Group; groups: Group[] }` where `Group = { key: string; label: string; hasPreview: boolean; items: Card[] }`
- **`FeedMachineContext`** — accumulated state: `cards`, `mode` (grid/feed/search), `pagination`, `activeCardId`, `grouping`
- **`FeedMachineEvent`** — intents: `FETCH_CARDS`, `CARDS_LOADED`, `CARD_SAVED`, `CARD_UPDATED`, `CARD_DELETED`, `RETRY`, `CHANGE_MODE`, `OPEN_CARD`, `CLOSE_CARD`

### Added — central XState feed machine (`packages/decision-tree/src/feedMachine.ts`)

A typed state machine that owns the entire card feed lifecycle:

```
idle → loading → (success | empty | error)
  success → loading (pagination)
  error → loading (retry)
  success → success (realtime update via CARD_SAVED/CARD_UPDATED)
  success → cardOpen (modal)
  cardOpen → success (close)
```

Machine uses XState v5 `setup()` API with typed context, events, guards, and invoked actors. All async operations (fetch cards, save card, enrichment dispatch) are modeled as invoked actors returning `Effect.Effect<A, E>`. Guards derive grouping, pagination state, and preview availability from context.

### Added — Effect-TS typed boundaries (`packages/decision-tree/src/effects.ts`)

Every async boundary in the machine is an `Effect`:

- `fetchFeedCards` — `Effect<PaginatedCards, FetchError, HttpClient>`
- `saveCard` — `Effect<Card, SaveError, HttpClient | EnrichmentDispatcher>`
- `subscribeToRealtime` — `Effect<Stream<CardEvent>, SubscribeError, SupabaseClient>`
- `generatePreview` — `Effect<PreviewUrl, GenerateError, ImageProxy>`

Effects are composed with retry policies (`Effect.retry`), timeouts (`Effect.timeout`), and cancellation via `Fiber`. The machine invokes effects, routes `onDone`/`onError` to the next state, and the UI only sees `snapshot.context` — never raw promises.

### Added — auto-grouping by preview availability (`packages/decision-tree/src/grouping.ts`)

Pure function `partitionByPreview(cards: Card[]): GroupedCards`:

1. Compute `PreviewInfo` for each card from `metadata.images`, `imageUrl`, carousel state, processing stage
2. Partition into `visualCards` (has any usable image/fallback) and `nonVisualCards` (all 6 tiers exhausted, or note with no content)
3. Items without previews auto-sink to a "No preview" section at the bottom of the masonry grid
4. When an enrichment pipeline completes and generates a preview, the card migrates from `nonVisualCards` to `visualCards` automatically via realtime update

### Added — lazy loading infrastructure (`web/src/lib/lazy.tsx`)

- `lazyCardRenderer(type: CardType)` — `React.lazy` wrapper that code-splits platform-specific card renderers (TwitterCard, InstagramCard, YouTubeCard, MovieCard, etc.)
- `LazyCardShell` — Suspense boundary with shimmer fallback matching card dimensions
- `lazyGraphBackend(backend: GraphRenderer)` — typed loader for Canvas/WebGL/Three backends
- All lazy boundaries include `ErrorBoundary` with retry button

### Modified — CardsCell delegates to machine

`CardsCell` is reduced to a React wrapper that:
1. Creates/reads the feed machine actor via `useActorRef`
2. Subscribes to `snapshot.context` for grouped cards, mode, active card
3. Dispatches events: `FETCH_CARDS` on mount, `CARD_SAVED` on realtime, `OPEN_CARD` on click
4. Renders the `GroupedCards` as sectioned masonry grid with `LazyCardShell` wrappers

### Modified — GraphClient delegates to machine

GraphClient reads graph data and renderer preference from the machine context instead of managing its own state.

## Capabilities

### New Capabilities

- **`decision-tree`** — central XState feed machine as single source of truth for card loading, grouping, and display state
- **`typed-effects`** — Effect-TS boundaries for all async operations with retry policies, timeouts, and fiber cancellation
- **`preview-aware-grouping`** — automatic partition of cards by visual preview availability, non-visual items sink to bottom
- **`lazy-card-renderers`** — code-split platform card renderers with Suspense + shimmer fallbacks
- **`lazy-graph-backends`** — typed lazy loading for Canvas/WebGL/Three graph renderers

### Not touched

- **Enrichment pipeline** — the backend enrichment flow is unchanged. The machine only invokes it as a typed effect.
- **Auth** — unchanged.
- **Spaces** — unchanged.
- **Graph clusters/annotations** — unchanged.
- **Existing cards/services** — they continue to work. The machine is a new orchestration layer on top.

## Impact

- **Schema** — none.
- **API** — none. The machine invokes existing GraphQL operations.
- **Dependencies** — new: `xstate@5`, `effect` (Effect-TS), `@xstate/react`. Added to root `package.json` and `web/package.json`.
- **Web** — approximately **350 LOC** new code across `packages/decision-tree/src/` (types, machine, effects, grouping). **50 LOC** changed in `CardsCell` (delegate to machine). **40 LOC** new in `web/src/lib/lazy.tsx`. **20 LOC** changed in `GraphClient`.
- **Tests** — machine tests: `feedMachine.test.ts` (state transitions, grouping logic, effect success/failure routing). Grouping tests: `grouping.test.ts` (partition correctness, edge cases: empty cards, all-no-preview, all-preview). Effect tests: `effects.test.ts` (retry policy, timeout, fiber cancellation).

## Out of Scope

- Full ReScript compiler integration — V1 uses TypeScript with strict discriminated unions that mirror ReScript's variant system. ReScript compiler and bindings are V2.
- Replacing ALL state with machines — V1 covers the card feed machine. Graph interaction, search, settings are V2.
- Effect-TS in the browser rendering path — V1 uses effects only for async boundaries (API calls, subscriptions). React rendering remains synchronous.
- Auto-grouping beyond preview availability — V1 partitions by preview only. Grouping by type, tag, or enrichment stage is V2.
- Streaming/SSR with Effect-TS — V1 is client-side only.
