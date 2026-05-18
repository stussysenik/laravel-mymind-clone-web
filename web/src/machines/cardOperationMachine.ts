/**
 * cardOperationMachine — Manages archive / delete / restore with optimistic UI.
 *
 * The machine applies the optimistic state change immediately (idle → operating),
 * then awaits server confirmation. On failure it reverts and sends an error
 * toast via the notification machine.
 *
 * States
 * ──────
 *  idle → operating → success → idle
 *               ↘ reverting → idle
 */

import { setup, assign, fromPromise } from 'xstate'

// ---------------------------------------------------------------------------
// TYPES
// ---------------------------------------------------------------------------

export type CardOperation = 'archive' | 'unarchive' | 'delete'

export interface CardOperationContext {
  cardId:    string | null
  operation: CardOperation | null
  error:     string | null
}

export type CardOperationEvent =
  | { type: 'ARCHIVE';   cardId: string; execute: () => Promise<void> }
  | { type: 'UNARCHIVE'; cardId: string; execute: () => Promise<void> }
  | { type: 'DELETE';    cardId: string; execute: () => Promise<void> }
  | { type: 'CONFIRM_SUCCESS' }
  | { type: 'CONFIRM_FAILURE'; error: string }
  | { type: 'RESET' }

// ---------------------------------------------------------------------------
// MACHINE
// ---------------------------------------------------------------------------

export const cardOperationMachine = setup({
  types: {
    context: {} as CardOperationContext,
    events:  {} as CardOperationEvent,
    input:   {} as { onSuccess?: (cardId: string, op: CardOperation) => void
                     onError?:   (cardId: string, op: CardOperation, error: string) => void },
  },

  actors: {
    executeOperation: fromPromise<void, { execute: () => Promise<void> }>(
      async ({ input }) => {
        await input.execute()
      },
    ),
  },

  actions: {
    setOperation: assign({
      cardId:    ({ event }) => {
        if ('cardId' in event) return event.cardId
        return null
      },
      operation: ({ event }) => {
        if (event.type === 'ARCHIVE')   return 'archive'
        if (event.type === 'UNARCHIVE') return 'unarchive'
        if (event.type === 'DELETE')    return 'delete'
        return null
      },
      error: null,
    }),
    setError: assign({
      error: ({ event }) =>
        event.type === 'CONFIRM_FAILURE' ? event.error : null,
    }),
    clearContext: assign({
      cardId: null, operation: null, error: null,
    }),
  },
}).createMachine({
  id:      'cardOperation',
  initial: 'idle',
  context: { cardId: null, operation: null, error: null },

  states: {
    idle: {
      on: {
        ARCHIVE:   { target: 'operating', actions: 'setOperation' },
        UNARCHIVE: { target: 'operating', actions: 'setOperation' },
        DELETE:    { target: 'operating', actions: 'setOperation' },
      },
    },

    operating: {
      invoke: {
        src:   'executeOperation',
        input: ({ event }) => ({
          execute: ('execute' in event ? event.execute : async () => {}) as () => Promise<void>,
        }),
        onDone:  'success',
        onError: {
          target:  'reverting',
          actions: assign({
            error: ({ event }) => String((event as { error: unknown }).error),
          }),
        },
      },
    },

    success: {
      after: {
        100: { target: 'idle', actions: 'clearContext' },
      },
    },

    reverting: {
      /** Give the UI a moment to show the error before resetting. */
      after: {
        2_000: { target: 'idle', actions: 'clearContext' },
      },
      on: {
        RESET: { target: 'idle', actions: 'clearContext' },
      },
    },
  },
})
