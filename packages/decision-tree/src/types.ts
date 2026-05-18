// =============================================================================
// Decision Tree — Core Types (ReScript-style strict discriminated unions)
//
// Every union has a _tag discriminant so TypeScript's switch is provably
// exhaustive. This mirrors ReScript's variant types. No optional fields on
// tagged unions — each variant carries exactly its data.
// =============================================================================

import type { Card, CardMetadata, CardType } from './card'

// =============================================================================
// PREVIEW INFO — disknowable union for card visual state
// =============================================================================

export type PreviewInfo =
  | { readonly _tag: 'HasPreview'; readonly url: string }
  | { readonly _tag: 'HasMultiplePreviews'; readonly urls: readonly string[] }
  | { readonly _tag: 'NoPreview' }
  | { readonly _tag: 'PreviewLoading'; readonly enrichmentStage: string | undefined }
  | { readonly _tag: 'PreviewFailed'; readonly errors: readonly string[] }

// =============================================================================
// LOADING STATE — Effect-TS-style discriminated union for any async data
// =============================================================================

export type LoadingState<A, E = Error> =
  | { readonly _tag: 'Idle' }
  | { readonly _tag: 'Loading' }
  | { readonly _tag: 'Refreshing'; readonly value: A }
  | { readonly _tag: 'Success'; readonly value: A }
  | { readonly _tag: 'Failure'; readonly error: E }

// =============================================================================
// FEED MODE — what view is the user in
// =============================================================================

export type FeedMode =
  | { readonly _tag: 'Grid' }
  | { readonly _tag: 'Feed' }
  | { readonly _tag: 'Search'; readonly query: string }

// =============================================================================
// CARD GROUP — a section of cards with a shared property
// =============================================================================

export interface CardGroup {
  readonly key: string
  readonly label: string
  readonly hasPreview: boolean
  readonly items: readonly Card[]
}

// =============================================================================
// GROUPED CARDS — the partitioned result
// =============================================================================

export interface GroupedCards {
  readonly visualCards: CardGroup
  readonly nonVisualCards: CardGroup
  readonly groups: readonly CardGroup[]
}

// =============================================================================
// PAGINATION — cursor/offset state
// =============================================================================

export interface PaginationState {
  readonly page: number
  readonly pageSize: number
  readonly total: number
  readonly hasMore: boolean
}

// =============================================================================
// FEED MACHINE CONTEXT — accumulated state in the decision tree
// =============================================================================

export interface FeedMachineContext {
  readonly cards: readonly Card[]
  readonly mode: FeedMode
  readonly pagination: PaginationState
  readonly activeCardId: string | null
  readonly grouping: GroupedCards | null
  readonly cardsLoading: LoadingState<readonly Card[], FeedError>
  readonly lastEvent: string
}

// =============================================================================
// FEED MACHINE EVENTS — intents dispatched to the decision tree
// =============================================================================

export type FeedMachineEvent =
  | { readonly type: 'FETCH_CARDS'; readonly mode: CardMode; readonly page?: number }
  | { readonly type: 'CARDS_LOADED'; readonly cards: readonly Card[]; readonly total: number; readonly page: number; readonly pageSize: number }
  | { readonly type: 'FETCH_FAILED'; readonly error: FeedError }
  | { readonly type: 'CARD_SAVED'; readonly card: Card }
  | { readonly type: 'CARD_UPDATED'; readonly card: Card }
  | { readonly type: 'CARD_DELETED'; readonly cardId: string }
  | { readonly type: 'OPEN_CARD'; readonly cardId: string }
  | { readonly type: 'CLOSE_CARD' }
  | { readonly type: 'RETRY' }
  | { readonly type: 'CHANGE_MODE'; readonly mode: FeedMode }
  | { readonly type: 'NEXT_PAGE' }
  | { readonly type: 'PREV_PAGE' }
  | { readonly type: 'REALTIME_UPDATE'; readonly partial: Partial<Card> & { readonly id: string } }

// =============================================================================
// CARD MODE — mirrors Prisma CardMode enum
// =============================================================================

export type CardMode = 'DEFAULT' | 'ARCHIVE' | 'TRASH'

// =============================================================================
// FEED ERROR — typed error channel
// =============================================================================

export interface FeedError {
  readonly _tag: 'FeedError'
  readonly message: string
  readonly code?: string | undefined
  readonly statusCode?: number | undefined
}

export const mkFeedError = (message: string, code?: string | undefined, statusCode?: number | undefined): FeedError => ({
  _tag: 'FeedError' as const,
  message,
  code,
  statusCode,
})

// =============================================================================
// EFFECT REQUIREMENTS — typed dependencies for Effect-TS
// =============================================================================

export interface HttpClient {
  readonly fetch: typeof fetch
}

export interface CardService {
  readonly getCards: (page: number, pageSize: number, mode: CardMode) => Promise<{ cards: readonly Card[]; total: number }>
  readonly saveCard: (input: SaveCardInput) => Promise<Card>
  readonly updateCard: (id: string, input: Partial<Card>) => Promise<Card>
  readonly deleteCard: (id: string) => Promise<void>
}

export interface SaveCardInput {
  readonly url?: string
  readonly type?: CardType
  readonly title?: string
  readonly content?: string
  readonly imageUrl?: string
  readonly tags?: string[]
}

// =============================================================================
// CARD TYPE — re-export for convenience
// =============================================================================

export { type Card, type CardMetadata, type CardType } from './card'

// =============================================================================
// MACHINE SNAPSHOT — what React components subscribe to
// =============================================================================

export interface FeedSnapshot {
  readonly value: string
  readonly context: FeedMachineContext
  readonly can: (event: FeedMachineEvent) => boolean
  readonly hasTag: (tag: string) => boolean
}
