import { Effect, Context, Layer } from 'effect'
import { supabase } from './supabaseClient'
import type { Card } from './types'

// =============================================================================
// DOMAIN ERRORS
// =============================================================================

export class AuthError extends Error {
  readonly _tag = 'AuthError'
}

export class SaveError extends Error {
  readonly _tag = 'SaveError'
}

export class FetchError extends Error {
  readonly _tag = 'FetchError'
}

// =============================================================================
// SERVICE DEFINITION
// =============================================================================

export interface CardService {
  readonly saveCard: (input: any) => Effect.Effect<Card, SaveError | AuthError>
  readonly getCards: (page: number, pageSize: number) => Effect.Effect<{ cards: Card[], total: number }, FetchError | AuthError>
}

export const CardService = Context.Tag<CardService>()

// =============================================================================
// LIVE IMPLEMENTATION
// =============================================================================

export const CardServiceLive = Layer.succeed(
  CardService,
  {
    saveCard: (input) =>
      Effect.gen(function* (_) {
        const { data, error } = yield* _(
          Effect.promise(() => 
            supabase.functions.invoke('graphql', {
              body: {
                query: `
                  mutation SaveCard($input: SaveCardInput!) {
                    saveCard(input: $input) {
                      id
                      userId
                      title
                      content
                      type
                      url
                      imageUrl
                      metadata
                      tags
                      createdAt
                      updatedAt
                    }
                  }
                `,
                variables: { input },
              }
            })
          )
        )

        if (error) yield* _(Effect.fail(new SaveError(error.message)))
        
        const card = data?.data?.saveCard
        if (!card) yield* _(Effect.fail(new SaveError('No card returned')))
        
        return card as Card
      }),

    getCards: (page, pageSize) =>
      Effect.gen(function* (_) {
        const { data, error } = yield* _(
          Effect.promise(() =>
            supabase.functions.invoke('graphql', {
              body: {
                query: `
                  query CardsQuery($page: Int!, $pageSize: Int!, $mode: CardMode!) {
                    cards(page: $page, pageSize: $pageSize, mode: $mode) {
                      cards {
                        id
                        userId
                        type
                        title
                        content
                        url
                        imageUrl
                        metadata
                        tags
                        createdAt
                        updatedAt
                      }
                      total
                    }
                  }
                `,
                variables: { page, pageSize, mode: 'DEFAULT' },
              }
            })
          )
        )

        if (error) yield* _(Effect.fail(new FetchError(error.message)))
        
        const result = data?.data?.cards
        if (!result) yield* _(Effect.fail(new FetchError('No cards returned')))
        
        return result
      })
  }
)
