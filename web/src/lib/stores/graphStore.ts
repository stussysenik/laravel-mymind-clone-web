import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type { RendererBackend, GraphDimension } from 'src/lib/graph-renderer-types'

export type GraphViewMode = 'graph' | 'list'

export interface ToastEntry {
  id: string
  message: string
  variant: 'success' | 'error' | 'info' | 'warning'
}

interface GraphState {
  minWeight: number
  filterPanelOpen: boolean
  graphViewMode: GraphViewMode
  graphDimension: GraphDimension
  graphRenderer: RendererBackend
  focusedNodeId: string | null
  selectedCardId: string | null
  clusterSheetOpen: boolean
  clusterListSheetOpen: boolean
  clusterSelectedNodeIds: Set<string>
  darkMode: boolean
  toastQueue: ToastEntry[]

  setMinWeight: (weight: number) => void
  setFilterPanelOpen: (open: boolean) => void
  setGraphViewMode: (mode: GraphViewMode) => void
  setGraphDimension: (dim: GraphDimension) => void
  setGraphRenderer: (renderer: RendererBackend) => void
  setFocusedNodeId: (id: string | null) => void
  setSelectedCardId: (id: string | null) => void
  setClusterSheetOpen: (open: boolean) => void
  setClusterListSheetOpen: (open: boolean) => void
  setClusterSelectedNodeIds: (ids: Set<string>) => void
  setDarkMode: (dark: boolean) => void
  addToast: (entry: ToastEntry) => void
  removeToast: (id: string) => void
}

function load<T>(key: string, fallback: T): T {
  try {
    const val = localStorage.getItem(key)
    return val ? (JSON.parse(val) as T) : fallback
  } catch {
    return fallback
  }
}

function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* noop */
  }
}

export const useGraphStore = create<GraphState>()(
  subscribeWithSelector((set) => ({
    minWeight: 1,
    filterPanelOpen: false,
    graphViewMode: load<GraphViewMode>('byoa_graph_view_mode', 'graph'),
    graphDimension: load<GraphDimension>('byoa_graph_dimension', '2d'),
    graphRenderer: load<RendererBackend>('byoa_graph_renderer', 'canvas'),
    focusedNodeId: null,
    selectedCardId: null,
    clusterSheetOpen: false,
    clusterListSheetOpen: false,
    clusterSelectedNodeIds: new Set<string>(),
    darkMode: typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
    toastQueue: [],

    setMinWeight: (weight) => set({ minWeight: weight }),
    setFilterPanelOpen: (open) => set({ filterPanelOpen: open }),
    setGraphViewMode: (mode) => {
      save('byoa_graph_view_mode', mode)
      set({ graphViewMode: mode })
    },
    setGraphDimension: (dim) => {
      save('byoa_graph_dimension', dim)
      set({ graphDimension: dim })
    },
    setGraphRenderer: (renderer) => {
      save('byoa_graph_renderer', renderer)
      set({ graphRenderer: renderer })
    },
    setFocusedNodeId: (id) => set({ focusedNodeId: id }),
    setSelectedCardId: (id) => set({ selectedCardId: id }),
    setClusterSheetOpen: (open) => set({ clusterSheetOpen: open }),
    setClusterListSheetOpen: (open) => set({ clusterListSheetOpen: open }),
    setClusterSelectedNodeIds: (ids) => set({ clusterSelectedNodeIds: ids }),
    setDarkMode: (dark) => set({ darkMode: dark }),
    addToast: (entry) => set((s) => ({ toastQueue: [...s.toastQueue, entry] })),
    removeToast: (id) => set((s) => ({ toastQueue: s.toastQueue.filter((t) => t.id !== id) })),
  })),
)
