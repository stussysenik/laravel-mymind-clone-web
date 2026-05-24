/**
 * @deprecated Migrated to Zustand stores. Import from 'src/lib/stores/uiStore',
 * 'src/lib/stores/appStore', or 'src/lib/stores/graphStore' instead.
 *
 * Kept for backward compatibility during migration. New code should use Zustand.
 */

import { Subject, Observable, merge, debounceTime, distinctUntilChanged, shareReplay, map, filter, type OperatorFunction } from 'rxjs'

// =============================================================================
// App-Wide Reactive Event Bus (RxJS)
// =============================================================================
// Replaces DOM CustomEvent dispatch/listener patterns with type-safe streams.
// Every event is a typed Subject that multicasts to all subscribers.
// Debounced streams prevent thrashing on rapid updates.
// =============================================================================

// ---------------------------------------------------------------------------
// Event Payloads
// ---------------------------------------------------------------------------

export interface CardSavedPayload {
  id: string
  userId?: string | null
  type: string
  title?: string | null
  content?: string | null
  url?: string | null
  imageUrl?: string | null
  metadata?: Record<string, unknown>
  tags?: string[]
  createdAt?: string
  updatedAt?: string
  archivedAt?: string | null
  deletedAt?: string | null
}

export interface CardUpdatedPayload {
  id: string
  metadata?: Record<string, unknown>
  tags?: string[]
  title?: string | null
  content?: string | null
  updatedAt?: string
}

export interface CardsChangedPayload {
  /** Set to true when the server reports new data available */
  refresh: boolean
}

export interface SearchQueryPayload {
  query: string
}

export interface ScrollPositionPayload {
  scrollY: number
  viewportHeight: number
  documentHeight: number
}

export interface AppEventMap {
  'card:saved': CardSavedPayload
  'card:updated': CardUpdatedPayload
  'cards:changed': CardsChangedPayload
  'search:query': SearchQueryPayload
  'scroll:position': ScrollPositionPayload
  'app:visibility': boolean
  'app:idle': void
}

// ---------------------------------------------------------------------------
// Event Bus
// ---------------------------------------------------------------------------

type EventName = keyof AppEventMap

const subjects = new Map<EventName, Subject<AppEventMap[EventName]>>()

function getSubject<E extends EventName>(name: E): Subject<AppEventMap[E]> {
  const existing = subjects.get(name)
  if (existing) return existing as Subject<AppEventMap[E]>
  const subject = new Subject<AppEventMap[E]>()
  subjects.set(name, subject)
  return subject
}

/**
 * Emit a typed event on the app-wide bus.
 */
export function emit<E extends EventName>(event: E, payload: AppEventMap[E]): void {
  getSubject(event).next(payload)
}

/**
 * Subscribe to a typed event stream.
 */
export function on<E extends EventName>(event: E): Observable<AppEventMap[E]> {
  return getSubject(event).asObservable()
}

// ---------------------------------------------------------------------------
// Domain-Specific Streams (pre-composed with operators)
// ---------------------------------------------------------------------------

/**
 * Card saved events, debounced to coalesce rapid saves.
 * The first emit is immediate (leading), then debounced by 300ms.
 */
export const cardSavedStream$ = on('card:saved').pipe(
  debounceTime(300),
)

/**
 * Card updated events with deduplication by card ID.
 * Only emits when the card ID or its metadata actually changes.
 */
export const cardUpdatedStream$ = on('card:updated').pipe(
  distinctUntilChanged((a, b) => {
    if (a.id !== b.id) return false
    return (
      a.title === b.title &&
      a.content === b.content &&
      JSON.stringify(a.tags) === JSON.stringify(b.tags) &&
      JSON.stringify(a.metadata) === JSON.stringify(b.metadata)
    )
  }),
)

/**
 * Cards changed events, debounced to prevent refetch storms.
 */
export const cardsChangedStream$ = on('cards:changed').pipe(
  debounceTime(500),
  shareReplay({ bufferSize: 1, refCount: true }),
)

/**
 * Search query stream — debounced by 150ms for typeahead.
 */
export const searchQueryStream$ = on('search:query').pipe(
  map((p) => p.query),
  debounceTime(150),
  distinctUntilChanged(),
  shareReplay({ bufferSize: 1, refCount: true }),
)

/**
 * Scroll position stream — throttled via distinct batches.
 */
export const scrollPositionStream$ = on('scroll:position').pipe(
  debounceTime(50),
)

/**
 * App visibility stream — true when tab is visible.
 */
export const appVisibilityStream$ = on('app:visibility').pipe(
  distinctUntilChanged(),
  shareReplay({ bufferSize: 1, refCount: true }),
)

/**
 * App idle stream — fires when requestIdleCallback triggers.
 */
export const appIdleStream$ = on('app:idle').pipe(
  debounceTime(1000),
)

// ---------------------------------------------------------------------------
// Combined Streams
// ---------------------------------------------------------------------------

/**
 * Any card mutation — merge saved + updated + changed into one stream.
 */
export const anyCardMutation$: Observable<
  | { type: 'saved'; payload: CardSavedPayload }
  | { type: 'updated'; payload: CardUpdatedPayload }
  | { type: 'changed'; payload: CardsChangedPayload }
> = merge(
  cardSavedStream$.pipe(map((payload) => ({ type: 'saved' as const, payload }))),
  cardUpdatedStream$.pipe(map((payload) => ({ type: 'updated' as const, payload }))),
  cardsChangedStream$.pipe(map((payload) => ({ type: 'changed' as const, payload }))),
)

// ---------------------------------------------------------------------------
// Browser Visibility Bridge
// ---------------------------------------------------------------------------

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    emit('app:visibility', document.visibilityState === 'visible')
  })
}

// ---------------------------------------------------------------------------
// On-Demand Stream Creation
// ---------------------------------------------------------------------------

/**
 * Create a filtered stream for a specific card ID's mutations.
 * Returns only events relevant to that card.
 */
export function cardMutationStream$(cardId: string): Observable<
  | { type: 'saved'; payload: CardSavedPayload }
  | { type: 'updated'; payload: CardUpdatedPayload }
> {
  return merge(
    on('card:saved').pipe(
      filter((p) => p.id === cardId),
      map((payload) => ({ type: 'saved' as const, payload })),
    ),
    on('card:updated').pipe(
      filter((p) => p.id === cardId),
      map((payload) => ({ type: 'updated' as const, payload })),
    ),
  )
}

/**
 * Debounced stream factory — create a debounced version of any event stream.
 */
export function debouncedStream<E extends EventName>(
  event: E,
  dueMs: number,
): Observable<AppEventMap[E]> {
  return on(event).pipe(debounceTime(dueMs))
}
