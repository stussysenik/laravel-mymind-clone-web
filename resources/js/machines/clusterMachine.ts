/**
 * clusterMachine — Manages the cluster selection → save flow.
 *
 * Long-press a node → machine starts flood-fill selection.
 * User names the cluster → machine saves it to the server.
 * On success → clears selection, closes sheet.
 * On failure → surfaces error, keeps sheet open for retry.
 *
 * States
 * ──────
 *  idle → selecting → confirming → saving → saved → idle
 *                            ↘ error → confirming (retry)
 */

import { setup, assign, fromPromise } from 'xstate'

// ---------------------------------------------------------------------------
// TYPES
// ---------------------------------------------------------------------------

export interface ClusterMachineContext {
  seedNodeId:      string | null
  selectedNodeIds: Set<string>
  name:            string
  note:            string
  error:           string | null
  savedClusterId:  string | null
}

export type ClusterMachineEvent =
  | { type: 'START_SELECTION'; seedNodeId: string; floodFillIds: Set<string> }
  | { type: 'TOGGLE_NODE'; nodeId: string }
  | { type: 'OPEN_SHEET' }
  | { type: 'SET_NAME'; name: string }
  | { type: 'SET_NOTE'; note: string }
  | { type: 'SAVE'; execute: (name: string, note: string, nodeIds: string[]) => Promise<string> }
  | { type: 'CANCEL' }
  | { type: 'RETRY' }
  | { type: 'RESTORE_CLUSTER'; nodeIds: Set<string> }

// ---------------------------------------------------------------------------
// MACHINE
// ---------------------------------------------------------------------------

export const clusterMachine = setup({
  types: {
    context: {} as ClusterMachineContext,
    events:  {} as ClusterMachineEvent,
  },

  actors: {
    saveCluster: fromPromise<string, {
      name:    string
      note:    string
      nodeIds: string[]
      execute: (name: string, note: string, nodeIds: string[]) => Promise<string>
    }>(async ({ input }) => {
      return input.execute(input.name, input.note, input.nodeIds)
    }),
  },

  actions: {
    startFloodFill: assign({
      seedNodeId:      ({ event }) => event.type === 'START_SELECTION' ? event.seedNodeId : null,
      selectedNodeIds: ({ event }) => event.type === 'START_SELECTION' ? event.floodFillIds : new Set<string>(),
    }),
    toggleNode: assign({
      selectedNodeIds: ({ context, event }) => {
        if (event.type !== 'TOGGLE_NODE') return context.selectedNodeIds
        const next = new Set(context.selectedNodeIds)
        if (next.has(event.nodeId)) {
          next.delete(event.nodeId)
        } else {
          next.add(event.nodeId)
        }
        return next
      },
    }),
    setName:  assign({ name:  ({ event }) => event.type === 'SET_NAME' ? event.name : '' }),
    setNote:  assign({ note:  ({ event }) => event.type === 'SET_NOTE' ? event.note : '' }),
    setError: assign({ error: ({ event }) => (event as { error?: string }).error ?? 'Unknown error' }),
    clearAll: assign({
      seedNodeId: null, selectedNodeIds: new Set<string>(),
      name: '', note: '', error: null, savedClusterId: null,
    }),
    setSavedId: assign({
      savedClusterId: ({ event }) => (event as { output?: string }).output ?? null,
    }),
    restoreSelection: assign({
      selectedNodeIds: ({ event }) =>
        event.type === 'RESTORE_CLUSTER' ? event.nodeIds : new Set<string>(),
    }),
  },
}).createMachine({
  id:      'cluster',
  initial: 'idle',
  context: {
    seedNodeId:      null,
    selectedNodeIds: new Set<string>(),
    name:            '',
    note:            '',
    error:           null,
    savedClusterId:  null,
  },

  states: {
    idle: {
      on: {
        START_SELECTION: { target: 'selecting',   actions: 'startFloodFill' },
        RESTORE_CLUSTER: { target: 'selecting',   actions: 'restoreSelection' },
      },
    },

    selecting: {
      on: {
        TOGGLE_NODE: { actions: 'toggleNode' },
        OPEN_SHEET:  'confirming',
        CANCEL:      { target: 'idle', actions: 'clearAll' },
      },
    },

    confirming: {
      on: {
        SET_NAME: { actions: 'setName' },
        SET_NOTE: { actions: 'setNote' },
        SAVE: {
          target: 'saving',
          guard:  ({ context }) => context.name.trim().length > 0,
        },
        CANCEL: { target: 'idle', actions: 'clearAll' },
      },
    },

    saving: {
      invoke: {
        src:   'saveCluster',
        input: ({ context, event }) => ({
          name:    context.name.trim(),
          note:    context.note.trim(),
          nodeIds: Array.from(context.selectedNodeIds),
          execute: (event as { execute?: (n: string, no: string, ids: string[]) => Promise<string> }).execute
            ?? (() => Promise.resolve('')),
        }),
        onDone:  {
          target:  'saved',
          actions: 'setSavedId',
        },
        onError: {
          target:  'error',
          actions: 'setError',
        },
      },
    },

    saved: {
      after: {
        500: { target: 'idle', actions: 'clearAll' },
      },
    },

    error: {
      on: {
        RETRY:  'confirming',
        CANCEL: { target: 'idle', actions: 'clearAll' },
      },
    },
  },
})
