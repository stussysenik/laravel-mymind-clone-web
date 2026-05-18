/**
 * graphMachine — Orchestrates the full graph loading lifecycle.
 *
 * Components NEVER manage graph load state. They send events here.
 * The machine decides what happens next — renderer loading, simulation
 * settle, timeouts, errors, refetch. All sequenced and explicit.
 *
 * States
 * ──────
 *  idle → awaitingData → loadingRenderer → simulating → settled
 *                    ↘ error ↗
 */

import { setup, assign, fromPromise, type ActorLogicFrom } from 'xstate'
import type { ComponentType } from 'react'

// ---------------------------------------------------------------------------
// TYPES
// ---------------------------------------------------------------------------

export interface GraphMachineContext {
  nodeCount: number
  edgeCount: number
  /** Loaded ForceGraph2D renderer component — null until ready */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rendererComponent: ComponentType<any> | null
  error: string | null
  /** How many times we've retried after a renderer error */
  retryCount: number
}

export type GraphMachineEvent =
  | { type: 'DATA_READY'; nodeCount: number; edgeCount: number }
  | { type: 'DATA_EMPTY' }
  | { type: 'ENGINE_STOPPED' }
  | { type: 'SETTLE_TIMEOUT' }
  | { type: 'RETRY' }
  | { type: 'REFETCH' }
  | { type: 'FILTER_CHANGED' }

// Phase labels shown to the user in the loading overlay
export const GRAPH_PHASE_LABELS: Record<string, string> = {
  idle:            'Initialising…',
  awaitingData:    'Loading your cards…',
  loadingRenderer: 'Preparing the renderer…',
  simulating:      'Laying out connections…',
  settled:         'Ready',
  error:           'Something went wrong',
}

// ---------------------------------------------------------------------------
// MACHINE
// ---------------------------------------------------------------------------

export const graphMachine = setup({
  types: {
    context: {} as GraphMachineContext,
    events:  {} as GraphMachineEvent,
  },

  actors: {
    /** Dynamically import the heavy ForceGraph2D renderer bundle. */
    loadRenderer: fromPromise(async () => {
      const mod = await import('react-force-graph-2d')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const Renderer = (mod.default as ComponentType<any> | undefined)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ?? ((mod as unknown as { ForceGraph2D?: ComponentType<any> }).ForceGraph2D ?? null)
      if (!Renderer) throw new Error('ForceGraph2D export not found in react-force-graph-2d')
      return Renderer
    }),
  },

  guards: {
    hasNodes:       ({ event }) => event.type === 'DATA_READY' && event.nodeCount > 0,
    canRetry:       ({ context }) => context.retryCount < 3,
  },

  actions: {
    clearError:     assign({ error: null }),
    incrementRetry: assign({ retryCount: ({ context }) => context.retryCount + 1 }),
    resetRetry:     assign({ retryCount: 0 }),
  },

  delays: {
    SETTLE_TIMEOUT: 8_000,
  },
}).createMachine({
  id: 'graph',
  initial: 'idle',
  context: {
    nodeCount:         0,
    edgeCount:         0,
    rendererComponent: null,
    error:             null,
    retryCount:        0,
  },

  states: {
    idle: {
      on: {
        DATA_READY:  { target: 'loadingRenderer', actions: assign({ nodeCount: ({ event }) => event.nodeCount, edgeCount: ({ event }) => event.edgeCount }) },
        DATA_EMPTY:  'settled', // empty graph is still "done"
      },
    },

    awaitingData: {
      // Used when the cell is in its Loading phase — GraphCell sends DATA_READY once Success fires.
      on: {
        DATA_READY: {
          target:  'loadingRenderer',
          actions: assign({
            nodeCount: ({ event }) => event.nodeCount,
            edgeCount: ({ event }) => event.edgeCount,
          }),
        },
        DATA_EMPTY: 'settled',
      },
    },

    loadingRenderer: {
      entry: assign({ error: null }),
      invoke: {
        src:    'loadRenderer',
        onDone: {
          target:  'simulating',
          actions: assign({ rendererComponent: ({ event }) => event.output }),
        },
        onError: {
          target:  'error',
          actions: assign({ error: ({ event }) => String((event as { error: unknown }).error) }),
        },
      },
    },

    simulating: {
      after: {
        SETTLE_TIMEOUT: { target: 'settled' },
      },
      on: {
        ENGINE_STOPPED:  'settled',
        SETTLE_TIMEOUT:  'settled',
      },
    },

    settled: {
      on: {
        REFETCH:        { target: 'awaitingData', actions: 'resetRetry' },
        FILTER_CHANGED: 'settled', // stays settled — filtering is instant client-side
      },
    },

    error: {
      on: {
        RETRY: [
          {
            guard:   'canRetry',
            target:  'loadingRenderer',
            actions: ['incrementRetry', 'clearError'],
          },
          {
            target: 'error', // stay — max retries reached
          },
        ],
      },
    },
  },
})

export type GraphMachineLogic = ActorLogicFrom<typeof graphMachine>
