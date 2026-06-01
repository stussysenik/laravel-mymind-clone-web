import { Effect, Schedule, Duration, pipe } from 'effect'
import type { Card } from './card'
import type { CardMode, FeedError, SaveCardInput, HttpClient } from './types'
import { mkFeedError } from './types'
import { computePreviewInfo, hasPreview } from './grouping'

// =============================================================================
// Requirements — injectable services
// =============================================================================

export class ApiClient extends Effect.Tag('ApiClient')<
  ApiClient,
  {
    readonly fetch: (url: string, init?: RequestInit) => Promise<Response>
  }
>() {}

const retryPolicy = Schedule.exponential(Duration.seconds(1)).pipe(
  Schedule.compose(Schedule.recurs(3)),
  Schedule.whileInput((error: unknown) => {
    if (error instanceof Error) {
      return error.message.includes('network') || error.message.includes('timeout')
    }
    return false
  }),
)

const API_BASE = '/api'

// =============================================================================
// Fetch feed cards
// =============================================================================

export interface PaginatedCards {
  readonly cards: readonly Card[]
  readonly total: number
  readonly page: number
  readonly pageSize: number
}

export const fetchFeedCards = (
  page: number,
  pageSize: number,
  mode: CardMode,
): Effect.Effect<PaginatedCards, FeedError, ApiClient> =>
  Effect.gen(function* () {
    const client = yield* ApiClient

    const params = new URLSearchParams({ page: String(page), per_page: String(pageSize) })
    if (mode === 'ARCHIVE') params.set('archived', '1')
    else if (mode === 'TRASH') params.set('trashed', '1')

    const result = yield* Effect.tryPromise({
      try: async () => {
        const res = await client.fetch(`${API_BASE}/cards?${params}`, {
          headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`)
        const json = await res.json()
        const cards = Array.isArray(json) ? json : json.data ?? []
        return { cards, total: json.meta?.total ?? cards.length, page, pageSize }
      },
      catch: (error) =>
        mkFeedError(
          error instanceof Error ? error.message : 'Failed to fetch cards',
          'FETCH_ERROR',
        ),
    })

    return result
  }).pipe(
    Effect.retry(retryPolicy),
    Effect.timeout(Duration.seconds(15)),
    Effect.catchTag('TimeoutException', () =>
      Effect.fail(mkFeedError('Request timed out', 'TIMEOUT_ERROR')),
    ),
  )

// =============================================================================
// Save a new card
// =============================================================================

export const saveCardEffect = (
  input: SaveCardInput,
): Effect.Effect<Card, FeedError, ApiClient> =>
  Effect.gen(function* () {
    const client = yield* ApiClient

    const result = yield* Effect.tryPromise({
      try: async () => {
        const res = await client.fetch(`${API_BASE}/cards`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({
            url: input.url,
            type: input.type ?? 'link',
            title: input.title,
            content: input.content,
            tags: input.tags,
            ...(input.imageUrl ? { imageUrl: input.imageUrl } : {}),
          }),
        })
        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          throw new Error(body.message ?? `HTTP ${res.status}`)
        }
        return (await res.json()).data ?? (await res.json())
      },
      catch: (error) =>
        mkFeedError(
          error instanceof Error ? error.message : 'Failed to save card',
          'SAVE_ERROR',
        ),
    })

    return result as Card
  }).pipe(
    Effect.timeout(Duration.seconds(30)),
    Effect.catchTag('TimeoutException', () =>
      Effect.fail(mkFeedError('Save timed out', 'TIMEOUT_ERROR')),
    ),
  )

// =============================================================================
// Validate card for save — reject cards that will have no visual preview
// =============================================================================

export interface ValidationResult {
  readonly valid: boolean
  readonly reason: string | null
}

export const validateCardForSave = (
  input: SaveCardInput,
): Effect.Effect<ValidationResult, never, never> =>
  Effect.sync(() => {
    if (!input.url && input.type !== 'note') {
      return { valid: false, reason: 'URL is required for non-note cards' }
    }

    if (input.type === 'note') {
      return { valid: true, reason: null }
    }

    if (input.imageUrl) {
      return { valid: true, reason: null }
    }

    return { valid: true, reason: 'Card will be auto-archived until a preview is captured' }
  })

// =============================================================================
// Partition cards by preview availability
// =============================================================================

export const partitionCardsByPreview = (
  cards: readonly Card[],
): Effect.Effect<{ visual: readonly Card[]; nonVisual: readonly Card[] }, never, never> =>
  Effect.sync(() => {
    const visual: Card[] = []
    const nonVisual: Card[] = []

    for (const card of cards) {
      const preview = computePreviewInfo(card)
      if (hasPreview(preview)) {
        visual.push(card)
      } else {
        nonVisual.push(card)
      }
    }

    return { visual, nonVisual }
  })

// =============================================================================
// Run an effect and produce a result snapshot
// =============================================================================

export interface EffectResult<A, E = FeedError> {
  readonly loading: boolean
  readonly result: A | null
  readonly error: E | null
}

export function runEffect<A, E>(
  effect: Effect.Effect<A, E>,
): Effect.Effect<EffectResult<A, E>, never> {
  return pipe(
    effect,
    Effect.match({
      onSuccess: (result): EffectResult<A, E> => ({
        loading: false,
        result,
        error: null,
      }),
      onFailure: (error): EffectResult<A, E> => ({
        loading: false,
        result: null,
        error,
      }),
    }),
  )
}

export { Effect, Schedule, Duration, Fiber } from 'effect'
