/**
 * filterMachine — Debounced edge-weight filter for the graph.
 *
 * The slider fires SET_WEIGHT on every input event (very fast).
 * This machine debounces those into a single APPLY after 150ms of
 * silence — so the heavy graphData recalculation only runs once
 * per gesture, not once per pixel of slider movement.
 *
 * States
 * ──────
 *  idle → pending (debouncing) → idle
 */

import { setup, assign } from 'xstate'

// ---------------------------------------------------------------------------
// TYPES
// ---------------------------------------------------------------------------

export interface FilterMachineContext {
  pendingWeight: number
  appliedWeight: number
  minBound:      number
  maxBound:      number
}

export type FilterMachineEvent =
  | { type: 'SET_WEIGHT'; weight: number }
  | { type: 'RESET' }
  | { type: 'SET_BOUNDS'; min: number; max: number }

// ---------------------------------------------------------------------------
// MACHINE
// ---------------------------------------------------------------------------

export const filterMachine = setup({
  types: {
    context: {} as FilterMachineContext,
    events:  {} as FilterMachineEvent,
  },
  delays: {
    DEBOUNCE: 150,
  },
  actions: {
    setPending: assign({
      pendingWeight: ({ event }) =>
        event.type === 'SET_WEIGHT' ? event.weight : 1,
    }),
    applyPending: assign({
      appliedWeight: ({ context }) => context.pendingWeight,
    }),
    reset: assign({
      pendingWeight: 1,
      appliedWeight: 1,
    }),
    setBounds: assign({
      minBound: ({ event }) => event.type === 'SET_BOUNDS' ? event.min : 1,
      maxBound: ({ event }) => event.type === 'SET_BOUNDS' ? event.max : 5,
    }),
  },
}).createMachine({
  id:      'filter',
  initial: 'idle',
  context: {
    pendingWeight: 1,
    appliedWeight: 1,
    minBound:      1,
    maxBound:      5,
  },

  states: {
    idle: {
      on: {
        SET_WEIGHT: { target: 'pending', actions: 'setPending' },
        RESET:      { actions: 'reset' },
        SET_BOUNDS: { actions: 'setBounds' },
      },
    },

    pending: {
      on: {
        /** New slider input resets the debounce timer. */
        SET_WEIGHT: { target: 'pending', actions: 'setPending', reenter: true },
        RESET:      { target: 'idle',    actions: 'reset' },
      },
      after: {
        DEBOUNCE: {
          target:  'idle',
          actions: 'applyPending',
        },
      },
    },
  },
})
