import { useMachine } from '@xstate/react'
import { feedMachine } from '@byoa/decision-tree'
import { fromPromise } from 'xstate'
import axios from 'axios'
import { useMemo, useEffect } from 'react'

export function useFeedMachine(initialCards: readonly any[] = [], initialPagination: any = {}) {
  const machine = useMemo(() => {
    return feedMachine.provide({
      actors: {
        fetchCards: fromPromise(async ({ input }) => {
          const { page, pageSize, mode } = input
          const response = await axios.get('/api/cards', {
            params: { page, pageSize, mode }
          })
          return {
            cards: response.data.data,
            total: response.data.meta.total,
            page: response.data.meta.current_page,
            pageSize: response.data.meta.per_page,
          }
        }),
      }
    })
  }, [])

  const page = initialPagination.current_page || 1
  const pageSize = initialPagination.per_page || 24
  const total = initialPagination.total || 0

  const [state, send] = useMachine(machine)

  useEffect(() => {
    if (initialCards.length > 0) {
      send({
        type: 'CARDS_LOADED',
        cards: initialCards,
        total,
        page,
        pageSize,
      })
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return [state, send] as const
}
