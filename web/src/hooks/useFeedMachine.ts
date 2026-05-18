// =============================================================================
// Decision Tree — useFeedMachine hook
//
// Integrates the XState feed machine with React components.
// Consumed by CardsCell and GraphClient.
// =============================================================================

import { useCallback, useMemo, useRef } from 'react'
import { createActor, fromPromise } from 'xstate'
import { useActor } from '@xstate/react'
import { feedMachine, getGroupedCards, getActiveCard, getPagination } from '@byoa/decision-tree'
import type { Card, CardMode } from '@byoa/decision-tree'

interface FeedMachineOptions {
  readonly mode?: CardMode
  readonly fetchCards: (page: number, pageSize: number, mode: CardMode) => Promise<{
    cards: readonly Card[]
    total: number
    page: number
    pageSize: number
  }>
}

/**
 * Creates a feed machine actor with the provided card fetcher and mode.
 * Returns state snapshot + event dispatchers for the React component.
 */
export function useFeedMachine(options: FeedMachineOptions) {
  const { fetchCards: fetcher, mode = 'DEFAULT' } = options
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  // Create the machine actor with the fetchCards implementation provided
  const machineRef = useRef(
    createActor(
      feedMachine.provide({
        actors: {
          fetchCards: fromPromise(
            async ({ input }: { input: { page: number; pageSize: number; mode: CardMode } }) => {
              return fetcherRef.current(input.page, input.pageSize, input.mode)
            },
          ),
        },
      }),
    ),
  )

  // Start and subscribe
  const [snapshot, send] = useActor(machineRef.current)

  // Dispatch helpers — stable callbacks
  const fetchCards = useCallback(
    (page?: number) => {
      send({ type: 'FETCH_CARDS', mode, page })
    },
    [send, mode],
  )

  const saveCard = useCallback(
    (card: Card) => {
      send({ type: 'CARD_SAVED', card })
    },
    [send],
  )

  const updateCard = useCallback(
    (card: Card) => {
      send({ type: 'CARD_UPDATED', card })
    },
    [send],
  )

  const deleteCard = useCallback(
    (cardId: string) => {
      send({ type: 'CARD_DELETED', cardId })
    },
    [send],
  )

  const openCard = useCallback(
    (cardId: string) => {
      send({ type: 'OPEN_CARD', cardId })
    },
    [send],
  )

  const closeCard = useCallback(() => {
    send({ type: 'CLOSE_CARD' })
  }, [send])

  const retry = useCallback(() => {
    send({ type: 'RETRY' })
  }, [send])

  const nextPage = useCallback(() => {
    send({ type: 'NEXT_PAGE' })
  }, [send])

  const prevPage = useCallback(() => {
    send({ type: 'PREV_PAGE' })
  }, [send])

  // Derived state — computed from snapshot context
  const groupedCards = useMemo(() => getGroupedCards(snapshot.context), [snapshot.context])
  const activeCard = useMemo(() => getActiveCard(snapshot.context), [snapshot.context])
  const pagination = useMemo(() => getPagination(snapshot.context), [snapshot.context])

  return {
    snapshot,
    state: snapshot.value,
    context: snapshot.context,
    groupedCards,
    activeCard,
    pagination,
    fetchCards,
    saveCard,
    updateCard,
    deleteCard,
    openCard,
    closeCard,
    retry,
    nextPage,
    prevPage,
    send,
  }
}
