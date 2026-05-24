/**
 * Jotai atoms — global state primitives for the graph view.
 *
 * Rule: atoms hold raw data or simple derived values only.
 * Complex async logic lives in XState machines, NOT here.
 * Components read atoms and send events to machines — never
 * compute business logic inside a component.
 */

/**
 * @deprecated Migrated to useGraphStore (Zustand). Import from 'src/lib/stores/graphStore' instead.
 */

import { atom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import type { RendererBackend, GraphDimension } from 'src/lib/graph-renderer-types'

export const minWeightAtom = atom<number>(1)
export const filterPanelOpenAtom = atom<boolean>(false)

export type GraphViewMode = 'graph' | 'list'
export const graphViewModeAtom = atomWithStorage<GraphViewMode>('byoa_graph_view_mode', 'graph')
export const graphDimensionAtom = atomWithStorage<GraphDimension>('byoa_graph_dimension', '2d')
export const graphRendererAtom = atomWithStorage<RendererBackend>('byoa_graph_renderer', 'canvas')

export const focusedNodeIdAtom = atom<string | null>(null)
export const selectedCardIdAtom = atom<string | null>(null)
export const clusterSheetOpenAtom = atom<boolean>(false)
export const clusterListSheetOpenAtom = atom<boolean>(false)
export const clusterSelectedNodeIdsAtom = atom<Set<string>>(new Set<string>())

const _darkModeBase = atom<boolean>(typeof window !== 'undefined' ? window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false : false)
export const darkModeAtom = atom((get) => get(_darkModeBase), (_get, set, next: boolean) => set(_darkModeBase, next))

export type ToastEntry = { id: string; message: string; variant: 'success' | 'error' | 'info' | 'warning' }
export const toastQueueAtom = atom<ToastEntry[]>([])
