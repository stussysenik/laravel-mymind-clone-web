// =============================================================================
// Decision Tree — Central XState Feed Machine
//
// This machine is the single source of truth for the card feed lifecycle:
//  - Owns loading/idle/empty/success/error states
//  - Routes all data fetching through typed Effect boundaries
//  - Derives grouping from context via pure functions
//  - Handles realtime updates, pagination, and card modal state
//
// Backend (API) provides facts via invoked actors.
// Frontend (React) renders snapshots — no business logic in components.
// Business logic lives in guards and `always` transitions.
// =============================================================================

import { setup, assign, fromPromise, fromCallback, raise } from 'xstate'
import type { Card } from './card'
import type {
  FeedMachineContext,
  FeedMachineEvent,
  FeedError,
  FeedMode,
  PaginationState,
  LoadingState,
  CardMode,
} from './types'
import { partitionByPreview } from './grouping'

// =============================================================================
// Initial context factory
// =============================================================================

function initialContext(): FeedMachineContext {
  return {
    cards: [],
    mode: { _tag: 'Grid' } as FeedMode,
    pagination: { page: 1, pageSize: 24, total: 0, hasMore: false },
    activeCardId: null,
    grouping: null,
    cardsLoading: { _tag: 'Idle' } as LoadingState<readonly Card[], FeedError>,
    lastEvent: '',
  }
}

// =============================================================================
// Guards — pure functions on context
// =============================================================================

function hasCards({ context }: { context: FeedMachineContext }): boolean {
  return context.cards.length > 0
}

function hasMorePages({ context }: { context: FeedMachineContext }): boolean {
  return context.pagination.hasMore
}

function isOnFirstPage({ context }: { context: FeedMachineContext }): boolean {
  return context.pagination.page > 1
}

function isGridMode({ context }: { context: FeedMachineContext }): boolean {
  return context.mode._tag === 'Grid'
}

function hasActiveCard({ context }: { context: FeedMachineContext }): boolean {
  return context.activeCardId !== null
}

// =============================================================================
// Machine definition
// =============================================================================

export const feedMachine = setup({
  types: {
    context: {} as FeedMachineContext,
    events: {} as FeedMachineEvent,
    input: {} as { mode: CardMode },
  },

  guards: {
    hasCards,
    hasMorePages,
    isOnFirstPage,
    isGridMode,
    hasActiveCard,
  },

  actors: {
    /**
     * Fetch cards from the API.
     * The actor returns { cards, total, page, pageSize }.
     * In production, this is an Effect-TS effect with retry/timeout/cancellation.
     * Override via machine.provide({ actors: { fetchCards: ... } }) for testing.
     */
    fetchCards: fromPromise(
      async ({
        input,
      }: {
        input: { page: number; pageSize: number; mode: CardMode }
      }): Promise<{ cards: readonly Card[]; total: number; page: number; pageSize: number }> => {
        // Default: return empty result. Override in provide() for real usage.
        return { cards: [], total: 0, page: input.page, pageSize: input.pageSize }
      },
    ),

    /**
     * Realtime subscription callback.
     * Listens for card updates via Supabase realtime and dispatches events.
     */
    realtimeSubscription: fromCallback(
      ({
        sendBack,
        input,
      }: {
        sendBack: (event: FeedMachineEvent) => void
        input: { mode: CardMode }
      }) => {
        const handler = (event: CustomEvent<Card>) => {
          sendBack({ type: 'CARD_SAVED', card: event.detail })
        }

        if (typeof window !== 'undefined') {
          window.addEventListener('card-saved', handler as EventListener)
          window.addEventListener('cards-changed', handler as EventListener)

          return () => {
            window.removeEventListener('card-saved', handler as EventListener)
            window.removeEventListener('cards-changed', handler as EventListener)
          }
        }

        return () => {}
      },
    ),
  },

  actions: {
    /**
     * Set loading state to Loading.
     */
    setLoading: assign({
      cardsLoading: (): LoadingState<readonly Card[], FeedError> => ({
        _tag: 'Loading',
      }),
    }),

    /**
     * Store fetched cards and update pagination from invoked actor result.
     */
    assignCardsFromActor: assign({
      cards: ({ event }) => {
        // XState v5 invoke onDone: event has { output: ... }
        const ev = event as { output?: { cards?: readonly Card[] } }
        return ev.output?.cards ?? []
      },
      pagination: ({ event }): PaginationState => {
        const ev = event as { output?: { total?: number; page?: number; pageSize?: number } }
        const page = ev.output?.page ?? 1
        const pageSize = ev.output?.pageSize ?? 24
        const total = ev.output?.total ?? 0
        return { page, pageSize, total, hasMore: page * pageSize < total }
      },
      cardsLoading: (): LoadingState<readonly Card[], FeedError> => ({
        _tag: 'Idle',
      }),
      lastEvent: ({ event }) => event.type,
      grouping: ({ event }) => {
        const ev = event as { output?: { cards?: readonly Card[] } }
        return partitionByPreview(ev.output?.cards ?? [])
      },
    }),

    /**
     * Set cards loading to success.
     */
    setCardsSuccess: assign({
      cards: ({ event }) => {
        if (event.type === 'CARDS_LOADED') {
          return event.cards
        }
        return [] as readonly Card[]
      },
      pagination: ({ event }): PaginationState => {
        if (event.type === 'CARDS_LOADED') {
          return {
            page: event.page,
            pageSize: event.pageSize,
            total: event.total,
            hasMore: event.page * event.pageSize < event.total,
          }
        }
        return { page: 1, pageSize: 24, total: 0, hasMore: false }
      },
      cardsLoading: (): LoadingState<readonly Card[], FeedError> => ({
        _tag: 'Success',
        value: [],
      }),
      grouping: ({ context }) => partitionByPreview(context.cards),
      lastEvent: ({ event }) => event.type,
    }),

    /**
     * Set error state.
     */
    setError: assign({
      cardsLoading: ({ event }): LoadingState<readonly Card[], FeedError> => {
        if (event.type === 'FETCH_FAILED') {
          return { _tag: 'Failure', error: event.error }
        }
        return { _tag: 'Idle' }
      },
      lastEvent: ({ event }) => event.type,
    }),

    /**
     * Add a card (optimistic).
     */
    addCard: assign({
      cards: ({ context, event }) => {
        if (event.type === 'CARD_SAVED') {
          return [event.card, ...context.cards]
        }
        return context.cards
      },
      grouping: ({ context }) => partitionByPreview(context.cards),
    }),

    /**
     * Update a card in place.
     */
    updateCard: assign({
      cards: ({ context, event }) => {
        if (event.type === 'CARD_UPDATED') {
          return context.cards.map((c) => (c.id === event.card.id ? event.card : c))
        }
        if (event.type === 'REALTIME_UPDATE') {
          return context.cards.map((c) =>
            c.id === event.partial.id ? { ...c, ...event.partial } : c,
          )
        }
        return context.cards
      },
      grouping: ({ context }) => partitionByPreview(context.cards),
    }),

    /**
     * Remove a card.
     */
    removeCard: assign({
      cards: ({ context, event }) => {
        if (event.type === 'CARD_DELETED') {
          return context.cards.filter((c) => c.id !== event.cardId)
        }
        return context.cards
      },
      grouping: ({ context }) => partitionByPreview(context.cards),
    }),

    /**
     * Set the active card for modal.
     */
    setActiveCard: assign({
      activeCardId: ({ event }) => {
        if (event.type === 'OPEN_CARD') {
          return event.cardId
        }
        return null
      },
    }),

    /**
     * Clear the active card.
     */
    clearActiveCard: assign({
      activeCardId: (): null => null,
    }),

    /**
     * Recompute grouping after any card change.
     */
    recomputeGrouping: assign({
      grouping: ({ context }) => partitionByPreview(context.cards),
    }),

    /**
     * Update mode.
     */
    setMode: assign({
      mode: ({ event }) => {
        if (event.type === 'CHANGE_MODE') {
          return event.mode
        }
        return { _tag: 'Grid' } as FeedMode
      },
    }),
  },
}).createMachine({
  id: 'feed',

  initial: 'idle',

  context: initialContext(),

  states: {
    // -----------------------------------------------------------------------
    // IDLE — machine started, no fetch yet
    // -----------------------------------------------------------------------
    idle: {
      always: [
        { guard: 'hasCards', target: 'checking' },
      ],
      on: {
        FETCH_CARDS: {
          target: 'loading',
          actions: 'setLoading',
        },
        CARD_SAVED: {
          target: 'idle',
          actions: ['addCard', 'recomputeGrouping'],
        },
      },
    },

    // -----------------------------------------------------------------------
    // LOADING — fetching cards from API
    // -----------------------------------------------------------------------
    loading: {
      invoke: {
        src: 'fetchCards',
        input: ({ context }) => ({
          page: context.pagination.page,
          pageSize: context.pagination.pageSize,
          mode: 'DEFAULT',
        }),
        onDone: {
          target: 'checking',
          actions: 'assignCardsFromActor',
        },
        onError: {
          target: 'failure',
          actions: 'setError',
        },
      },
    },

    // -----------------------------------------------------------------------
    // CHECKING — evaluate guard conditions after load
    // -----------------------------------------------------------------------
    checking: {
      always: [
        { guard: 'hasCards', target: 'success' },
        { target: 'empty' },
      ],
    },

    // -----------------------------------------------------------------------
    // EMPTY — no cards, show empty state
    // -----------------------------------------------------------------------
    empty: {
      on: {
        FETCH_CARDS: {
          target: 'loading',
          actions: 'setLoading',
        },
        CARD_SAVED: {
          target: 'checking',
          actions: ['addCard', 'recomputeGrouping'],
        },
      },
    },

    // -----------------------------------------------------------------------
    // SUCCESS — cards displayed, machine idle
    // -----------------------------------------------------------------------
    success: {
      initial: 'browsing',

      invoke: {
        src: 'realtimeSubscription',
        input: () => ({ mode: 'DEFAULT' }),
      },

      on: {
        CARD_SAVED: {
          actions: ['addCard', 'recomputeGrouping'],
        },
        CARD_UPDATED: {
          actions: ['updateCard', 'recomputeGrouping'],
        },
        CARD_DELETED: {
          actions: ['removeCard', 'recomputeGrouping'],
        },
        REALTIME_UPDATE: {
          actions: ['updateCard', 'recomputeGrouping'],
        },
        CHANGE_MODE: {
          actions: 'setMode',
        },
      },

      states: {
        // -----------------------------------------------------------------
        // BROWSING — normal state, grid visible
        // -----------------------------------------------------------------
        browsing: {
          on: {
            OPEN_CARD: {
              target: 'cardOpen',
              actions: 'setActiveCard',
            },
            NEXT_PAGE: {
              target: '#feed.loading',
              guard: 'hasMorePages',
            },
            PREV_PAGE: {
              target: '#feed.loading',
              guard: 'isOnFirstPage',
            },
            FETCH_CARDS: {
              target: '#feed.loading',
              actions: 'setLoading',
            },
          },
        },

        // -----------------------------------------------------------------
        // CARD_OPEN — detail modal visible
        // -----------------------------------------------------------------
        cardOpen: {
          on: {
            CLOSE_CARD: {
              target: 'browsing',
              actions: 'clearActiveCard',
            },
            OPEN_CARD: {
              target: 'cardOpen',
              actions: 'setActiveCard',
            },
          },
        },
      },
    },

    // -----------------------------------------------------------------------
    // FAILURE — error fetching cards, retry available
    // -----------------------------------------------------------------------
    failure: {
      on: {
        RETRY: {
          target: 'loading',
          actions: 'setLoading',
        },
        FETCH_CARDS: {
          target: 'loading',
          actions: 'setLoading',
        },
      },
    },
  },
})

// =============================================================================
// Derived state helpers — pure functions on context
// =============================================================================

/**
 * Get the grouped cards from context. If grouping hasn't been computed yet,
 * compute it on the fly.
 */
export function getGroupedCards(context: FeedMachineContext) {
  if (context.grouping) return context.grouping
  return partitionByPreview(context.cards)
}

/**
 * Get the active card from context.
 */
export function getActiveCard(context: FeedMachineContext): Card | null {
  if (!context.activeCardId) return null
  return context.cards.find((c) => c.id === context.activeCardId) ?? null
}

/**
 * Get pagination info.
 */
export function getPagination(context: FeedMachineContext): PaginationState {
  return context.pagination
}

// =============================================================================
// Re-export machine type for consumers
// =============================================================================

export type FeedMachine = typeof feedMachine
