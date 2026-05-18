// =============================================================================
// Decision Tree — Effect-TS typed async boundaries
//
// Every async operation that crosses the machine boundary is modeled as an
// Effect<Success, Error, Requirements>. Effects carry:
//  - Success channel: what the operation produces
//  - Error channel: what can go wrong (typed, not thrown)
//  - Requirements: what services the effect needs (injectable)
//
// The machine invokes effects. React only sees snapshots — never raw promises.
// =============================================================================

import { Effect, Schedule, Duration, pipe } from 'effect'
import type { Card, CardType } from './card'
import type { CardMode, FeedError, SaveCardInput } from './types'
import { mkFeedError } from './types'

// =============================================================================
// Requirements (services injected via Effect.provideService)
// =============================================================================

export class GraphQLClient extends Effect.Tag('GraphQLClient')<
  GraphQLClient,
  {
    readonly query: <T>(query: string, variables?: Record<string, unknown>) => Promise<T>
    readonly mutate: <T>(mutation: string, variables?: Record<string, unknown>) => Promise<T>
  }
>() {}

// =============================================================================
// Retry policy — exponential backoff with 3 retries
// =============================================================================

const retryPolicy = Schedule.exponential(Duration.seconds(1)).pipe(
  Schedule.compose(Schedule.recurs(3)),
  Schedule.whileInput((error: unknown) => {
    if (error instanceof Error) {
      return error.message.includes('network') || error.message.includes('timeout')
    }
    return false
  }),
)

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
): Effect.Effect<PaginatedCards, FeedError, GraphQLClient> =>
  Effect.gen(function* () {
    const client = yield* GraphQLClient
    try {
      const result = yield* Effect.tryPromise({
        try: () =>
          client.query<{ cards: PaginatedCards }>(
            `
            query CardsQuery($page: Int!, $pageSize: Int!, $mode: CardMode!) {
              cards(page: $page, pageSize: $pageSize, mode: $mode) {
                cards { id userId type title content url imageUrl metadata tags createdAt updatedAt archivedAt deletedAt }
                total
                page
                pageSize
              }
            }
          `,
            { page, pageSize, mode },
          ),
        catch: (error) =>
          mkFeedError(
            error instanceof Error ? error.message : 'Failed to fetch cards',
            'FETCH_ERROR',
          ),
      })
      return result.cards
    } catch (error) {
      return yield* Effect.fail(
        mkFeedError(
          error instanceof Error ? error.message : 'GraphQL query failed',
          'GRAPHQL_ERROR',
        ),
      )
    }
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
): Effect.Effect<Card, FeedError, GraphQLClient> =>
  Effect.gen(function* () {
    const client = yield* GraphQLClient
    try {
      const result = yield* Effect.tryPromise({
        try: () =>
          client.mutate<{ saveCard: Card }>(
            `
            mutation SaveCard($input: SaveCardInput!) {
              saveCard(input: $input) {
                id userId type title content url imageUrl metadata tags createdAt updatedAt archivedAt deletedAt
              }
            }
          `,
            { input },
          ),
        catch: (error) =>
          mkFeedError(
            error instanceof Error ? error.message : 'Failed to save card',
            'SAVE_ERROR',
          ),
      })
      return result.saveCard
    } catch (error) {
      return yield* Effect.fail(
        mkFeedError(
          error instanceof Error ? error.message : 'Save mutation failed',
          'MUTATION_ERROR',
        ),
      )
    }
  }).pipe(
    Effect.timeout(Duration.seconds(30)),
    Effect.catchTag('TimeoutException', () =>
      Effect.fail(mkFeedError('Save timed out', 'TIMEOUT_ERROR')),
    ),
  )

// =============================================================================
// Run an effect and produce a LoadingState transition
// =============================================================================

export interface EffectResult<A, E = FeedError> {
  readonly loading: boolean
  readonly result: A | null
  readonly error: E | null
}

/**
 * Execute an effect and return success/failure as data (never throws).
 * Used by the machine's invoked actors to feed results into context.
 */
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

// =============================================================================
// Fiber — cancellable effect handle
// =============================================================================

export { Effect, Schedule, Duration, Fiber } from 'effect'
