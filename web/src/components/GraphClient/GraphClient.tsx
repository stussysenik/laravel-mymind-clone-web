/**
 * GraphClient — Force-directed knowledge graph.
 *
 * Architecture
 * ────────────
 *  graphMachine        → owns renderer loading + simulation lifecycle
 *  filterMachine       → debounced minWeight slider
 *  cardOperationMachine → archive / delete / restore with optimistic UI
 *  clusterMachine      → long-press flood-fill → save flow
 *  modalMachine        → card detail open/close with animation guard
 *  Jotai atoms         → focusedNodeId, viewMode, dimension, darkMode
 *
 *  Components only send Events. They never own logic.
 */

import {
  useState, useEffect, useCallback, useRef, useMemo,
  lazy, Suspense, type ComponentType,
} from 'react'

import { useMachine } from '@xstate/react'
import { useMutation, useQuery } from '@redwoodjs/web'

import { CardDetailModal }    from 'src/components/CardDetailModal/CardDetailModal'
import { ClusterListSheet }   from 'src/components/ClusterListSheet/ClusterListSheet'
import { ClusterSheet }       from 'src/components/ClusterSheet/ClusterSheet'
import { GraphDimensionToggle } from 'src/components/GraphDimensionToggle/GraphDimensionToggle'
import { GraphFilterPanel }   from 'src/components/GraphFilterPanel/GraphFilterPanel'
import { GraphDetailPanel }   from 'src/components/GraphDetailPanel/GraphDetailPanel'
import type { ConnectionItem } from 'src/components/GraphDetailPanel/GraphDetailPanel'
import { GraphListView }      from 'src/components/GraphListView/GraphListView'
import { GraphLoadingStage }  from 'src/components/GraphLoadingStage/GraphLoadingStage'
import { GraphTooltip }       from 'src/components/GraphTooltip/GraphTooltip'
import { useToast }           from 'src/components/Toast/Toast'
import { ViewModeToggle }     from 'src/components/ViewModeToggle/ViewModeToggle'
import { usePersistedViewMode } from 'src/hooks/usePersistedViewMode'
import { haptic }             from 'src/lib/haptics'
import type { GraphNode }     from 'src/lib/graph'
import type { RendererBackend, GraphDimension } from 'src/lib/graph-renderer-types'
import type { Card }          from 'src/lib/types'
import { CREATE_GRAPH_CLUSTER_MUTATION } from 'src/components/GraphClient/graphClustersFragments'
import { useClusterSelection } from 'src/components/GraphClient/useClusterSelection'
import type { ThreeGraphRendererHandle } from 'src/components/ThreeGraphRenderer/ThreeGraphRenderer'
import { Layers, Loader2, Network, Rows3 } from 'lucide-react'

import { useGraphStore } from 'src/lib/stores/graphStore'
import { graphMachine }        from 'src/machines/graphMachine'
import { filterMachine }       from 'src/machines/filterMachine'
import { cardOperationMachine } from 'src/machines/cardOperationMachine'
import { createModalMachine }  from 'src/machines/modalMachine'

// =============================================================================
// GRAPHQL
// =============================================================================

const CARD_QUERY = gql`
  query GraphCardQuery($id: String!) {
    card(id: $id) {
      id userId type title content url imageUrl metadata
      tags createdAt updatedAt archivedAt deletedAt
    }
  }
`
const ARCHIVE_CARD_MUTATION   = gql`mutation GraphArchiveCard($id: String!)   { archiveCard(id: $id)              { id archivedAt } }`
const UNARCHIVE_CARD_MUTATION = gql`mutation GraphUnarchiveCard($id: String!) { unarchiveCard(id: $id)            { id archivedAt } }`
const DELETE_CARD_MUTATION    = gql`mutation GraphDeleteCard($id: String!)    { deleteCard(id: $id, permanent: false) { id deletedAt } }`
const SET_GRAPH_DIMENSION     = gql`
  mutation GraphSetDimension($graphDimension: String!) {
    updateUserPreferences(graphDimension: $graphDimension) { userId graphDimension }
  }
`

// =============================================================================
// TYPES
// =============================================================================

interface GraphClientNode {
  id: string
  title?: string | null
  imageUrl?: string | null
  type: string
  tags: string[] | readonly string[]
  colors?: string[] | readonly string[] | null
  connections: number
  color?: string
}

interface GraphClientLink {
  source: string
  target: string
  sharedTags: string[] | readonly string[]
  weight: number
}

interface GraphClientProps {
  nodes: readonly GraphClientNode[]
  links: readonly GraphClientLink[]
  rendererBackend?: RendererBackend
  graphDimension?: GraphDimension
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type FGNode = any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type FGLink = any

// =============================================================================
// CONSTANTS
// =============================================================================

const TYPE_COLORS: Record<string, string> = {
  article: '#3B82F6', social: '#1DA1F2', video: '#EF4444',
  note: '#F59E0B',    image: '#8B5CF6',  book: '#10B981',
  movie: '#F97316',   product: '#6B7280',
}
const TYPE_INITIALS: Record<string, string> = {
  article: 'A', social: 'S', video: 'V', note: 'N',
  image: 'I',   book: 'B',   movie: 'M', product: 'P',
}

const EDGE_COLOR       = '#B8AD9E'
const DIM_ALPHA        = 0.08
const EDGE_BUDGET      = 4_000

const FONT_LABEL_PROMINENT = '600 12px Inter, system-ui, sans-serif'
const FONT_LABEL_NORMAL    = '10px Inter, system-ui, sans-serif'
const FONT_ORPHAN_INITIAL  = '600 5px Inter, system-ui, sans-serif'
const FONT_TAG_LABEL       = '9px Inter, system-ui, sans-serif'

// =============================================================================
// LAZY RENDERERS
// =============================================================================

const WebGLGraphRenderer = lazy(() =>
  import('src/components/WebGLGraphRenderer/WebGLGraphRenderer').then((m) => ({ default: m.WebGLGraphRenderer }))
)
const ThreeGraphRenderer = lazy(() =>
  import('src/components/ThreeGraphRenderer/ThreeGraphRenderer').then((m) => ({ default: m.ThreeGraphRenderer }))
)

// =============================================================================
// LAYOUT CACHE
// =============================================================================

const LAYOUT_CACHE_PREFIX = 'byoa_gl_v1_'
type LayoutPositions = Record<string, { x: number; y: number }>

function graphLayoutKey(nodeIds: readonly string[]): string {
  const sorted = [...nodeIds].sort().join('\x00')
  let h = 5381
  for (let i = 0; i < sorted.length; i++) {
    h = ((h << 5) + h + sorted.charCodeAt(i)) | 0
  }
  return LAYOUT_CACHE_PREFIX + Math.abs(h).toString(36)
}

function loadLayout(key: string): LayoutPositions | null {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null }
}

function saveLayout(key: string, nodes: ReadonlyArray<{ id: string; x?: number; y?: number }>): void {
  try {
    const positions: LayoutPositions = {}
    for (const n of nodes) {
      if (n.x != null && n.y != null && isFinite(n.x) && isFinite(n.y)) {
        positions[n.id] = { x: Math.round(n.x * 10) / 10, y: Math.round(n.y * 10) / 10 }
      }
    }
    localStorage.setItem(key, JSON.stringify(positions))
  } catch { /* storage full */ }
}

// =============================================================================
// HELPERS
// =============================================================================

function truncate(s: string | null | undefined, max: number): string {
  if (!s) return ''
  return s.length <= max ? s : s.slice(0, max) + '\u2026'
}

function getLinkEndpointId(endpoint: unknown): string | null {
  if (typeof endpoint === 'string') return endpoint
  if (endpoint && typeof endpoint === 'object' && 'id' in endpoint && typeof (endpoint as { id: unknown }).id === 'string')
    return (endpoint as { id: string }).id
  return null
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  if (typeof ctx.roundRect === 'function') { ctx.roundRect(x, y, w, h, r); return }
  const sr = Math.min(r, w / 2, h / 2)
  ctx.moveTo(x + sr, y)
  ctx.lineTo(x + w - sr, y);  ctx.quadraticCurveTo(x + w, y, x + w, y + sr)
  ctx.lineTo(x + w, y + h - sr); ctx.quadraticCurveTo(x + w, y + h, x + w - sr, y + h)
  ctx.lineTo(x + sr, y + h);  ctx.quadraticCurveTo(x, y + h, x, y + h - sr)
  ctx.lineTo(x, y + sr);      ctx.quadraticCurveTo(x, y, x + sr, y)
}

// =============================================================================
// CARD-DETAIL MODAL MACHINE — one instance per GraphClient mount
// =============================================================================

const cardDetailMachine = createModalMachine(280)

// =============================================================================
// COMPONENT
// =============================================================================

export function GraphClient({
  nodes, links, rendererBackend = 'canvas', graphDimension: serverDimension = '2d',
}: GraphClientProps) {

  // ── Machines ────────────────────────────────────────────────────────────────
  const [graphState, graphSend]   = useMachine(graphMachine)
  const [filterState, filterSend] = useMachine(filterMachine)
  const [cardOpState, cardOpSend] = useMachine(cardOperationMachine)
  const [modalState, modalSend]   = useMachine(cardDetailMachine)

  // ── Graph Store ──────────────────────────────────────────────────────────────
  const focusedNodeId = useGraphStore((s) => s.focusedNodeId)
  const darkMode = useGraphStore((s) => s.darkMode)
  const clusterSheetOpen = useGraphStore((s) => s.clusterSheetOpen)
  const clusterListSheetOpen = useGraphStore((s) => s.clusterListSheetOpen)
  const setFocusedNodeId = useGraphStore((s) => s.setFocusedNodeId)
  const setDarkMode = useGraphStore((s) => s.setDarkMode)
  const setClusterSheetOpen = useGraphStore((s) => s.setClusterSheetOpen)
  const setClusterListSheetOpen = useGraphStore((s) => s.setClusterListSheetOpen)

  // Persisted from server preferences, local override on toggle
  const [localDimension, setLocalDimension]     = useState<GraphDimension>(serverDimension)
  useEffect(() => { setLocalDimension(serverDimension) }, [serverDimension])

  // ── Derived from machines ────────────────────────────────────────────────────
  const minWeight         = filterState.context.appliedWeight
  const graphPhase        = graphState.value as string
  const rendererComponent = graphState.context.rendererComponent

  // The graph is visible once the machine reaches "settled"
  const graphSettled = graphState.matches('settled')
  // Show the loading overlay while not settled and not in error
  const showLoadingOverlay = !graphState.matches('settled') && !graphState.matches('error')

  // Card detail modal — payload is the card ID
  const selectedCardId = modalState.matches('open') || modalState.matches('closing')
    ? (modalState.context.payload as string | null)
    : null

  // ── Toast ────────────────────────────────────────────────────────────────────
  const { showToast } = useToast()

  // ── Mutations ────────────────────────────────────────────────────────────────
  const [setDimensionMutation] = useMutation(SET_GRAPH_DIMENSION, {
    onError: () => setLocalDimension(serverDimension),
  })
  const [archiveCardMutation]   = useMutation(ARCHIVE_CARD_MUTATION)
  const [unarchiveCardMutation] = useMutation(UNARCHIVE_CARD_MUTATION)
  const [deleteCardMutation]    = useMutation(DELETE_CARD_MUTATION)
  const [createClusterMutation] = useMutation(CREATE_GRAPH_CLUSTER_MUTATION, {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    update(cache, { data }: any) {
      const newCluster = data?.createGraphCluster
      if (!newCluster) return
      cache.modify({
        fields: {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          graphClusters(existing: any[] = []) { return [newCluster, ...existing] },
        },
      })
    },
  })

  // ── Card query (for detail modal) ────────────────────────────────────────────
  const { data: cardData, loading: cardLoading } = useQuery(CARD_QUERY, {
    variables: { id: selectedCardId },
    skip: !selectedCardId,
  })
  const selectedCard: Card | null = cardData?.card ?? null

  // ── Cache for graph mutations (remove node from cached graphData) ─────────────
  const removeCardFromGraphCache = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (cache: any, cardId: string) => {
      cache.modify({
        fields: {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          graphData(existing: any, { readField }: { readField: (f: string, o?: any) => unknown }) {
            if (!existing || typeof existing !== 'object') return existing
            return {
              ...existing,
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              nodes: Array.isArray(existing.nodes) ? existing.nodes.filter((n: any) => readField('id', n) !== cardId) : existing.nodes,
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              links: Array.isArray(existing.links) ? existing.links.filter((l: any) => {
                const src = readField('source', l); const tgt = readField('target', l)
                return src !== cardId && tgt !== cardId
              }) : existing.links,
            }
          },
        },
      })
      cache.evict({ id: `GraphNode:${cardId}` })
      cache.gc()
    },
    []
  )

  // ── Card operations — send event to machine, machine calls mutation ───────────
  const handleArchive = useCallback((cardId: string) => {
    modalSend({ type: 'CLOSE' })
    setFocusedNodeId(null)
    cardOpSend({
      type: 'ARCHIVE',
      cardId,
      execute: () => archiveCardMutation({ variables: { id: cardId } }).then(() => {
        showToast('Card archived', 'success')
      }),
    })
  }, [modalSend, setFocusedNodeId, cardOpSend, archiveCardMutation, showToast])

  const handleDelete = useCallback((cardId: string) => {
    modalSend({ type: 'CLOSE' })
    setFocusedNodeId(null)
    cardOpSend({
      type: 'DELETE',
      cardId,
      execute: () => deleteCardMutation({
        variables: { id: cardId },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        update: (cache: any) => { removeCardFromGraphCache(cache, cardId); cache.evict({ id: `Card:${cardId}` }); cache.gc() },
      }).then(() => showToast('Card moved to trash', 'info')),
    })
  }, [modalSend, setFocusedNodeId, cardOpSend, deleteCardMutation, removeCardFromGraphCache, showToast])

  const handleRestore = useCallback((cardId: string) => {
    modalSend({ type: 'CLOSE' })
    cardOpSend({
      type: 'UNARCHIVE',
      cardId,
      execute: () => unarchiveCardMutation({ variables: { id: cardId } }).then(() => showToast('Card unarchived', 'success')),
    })
  }, [modalSend, cardOpSend, unarchiveCardMutation, showToast])

  // ── Dimension toggle ──────────────────────────────────────────────────────────
  const handleDimensionChange = useCallback((next: GraphDimension) => {
    if (next === localDimension) return
    setLocalDimension(next)
    setDimensionMutation({ variables: { graphDimension: next } })
  }, [localDimension, setDimensionMutation])

  const effectiveRenderer: RendererBackend = localDimension === '3d'
    ? 'three'
    : (rendererBackend === 'three' ? 'canvas' : rendererBackend)

  // ── View mode ─────────────────────────────────────────────────────────────────
  const [viewMode, setViewMode] = usePersistedViewMode('byoa_graph_view_mode', ['graph', 'list'] as const, 'graph')

  // ── Dark mode sync ───────────────────────────────────────────────────────────
  const darkModeRef = useRef(darkMode)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const mql = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = (e: MediaQueryListEvent) => {
      darkModeRef.current = e.matches
      setDarkMode(e.matches)
    }
    darkModeRef.current = mql.matches
    mql.addEventListener('change', handler)
    return () => mql.removeEventListener('change', handler)
  }, [setDarkMode])

  // ── Dimensions + resize ───────────────────────────────────────────────────────
  const containerRef = useRef<HTMLDivElement>(null)
  const fgRef        = useRef<FGNode>(null)
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 })
  const isMobile = dimensions.width < 768

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => {
      if (!containerRef.current) return
      const w = containerRef.current.clientWidth
      const h = containerRef.current.clientHeight
      if (w > 0 && h > 0) setDimensions({ width: w, height: h })
    }
    let obs: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') { obs = new ResizeObserver(update); obs.observe(el) }
    update()
    window.addEventListener('resize', update)
    return () => { obs?.disconnect(); window.removeEventListener('resize', update) }
  }, [])

  // ── Signal graphMachine once data arrives (component mounted = data ready) ────
  useEffect(() => {
    if (nodes.length === 0) {
      graphSend({ type: 'DATA_EMPTY' })
    } else {
      graphSend({ type: 'DATA_READY', nodeCount: nodes.length, edgeCount: links.length })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // intentionally once — data arrives via Cell Success

  // ── Error → switch to list view ───────────────────────────────────────────────
  useEffect(() => {
    if (graphState.matches('error') && viewMode === 'graph') setViewMode('list')
  }, [graphState, viewMode, setViewMode])

  // ── Layout cache ──────────────────────────────────────────────────────────────
  const layoutKeyRef     = useRef<string>('')
  const hasCachedLayout  = useRef(false)

  // ── Graph data + filtering ────────────────────────────────────────────────────
  const graphData = useMemo(() => {
    const key    = graphLayoutKey(nodes.map((n) => n.id))
    layoutKeyRef.current = key
    const cached = typeof window !== 'undefined' ? loadLayout(key) : null
    hasCachedLayout.current = cached !== null

    const colouredNodes = nodes.map((n) => {
      const pos = cached?.[n.id]
      return {
        ...n,
        color: n.colors?.[0] ?? TYPE_COLORS[n.type] ?? '#6B7280',
        ...(pos ? { x: pos.x, y: pos.y } : {}),
      }
    })

    // filterMachine's appliedWeight (debounced) drives edge filtering
    const afterMin = links.filter((l) => l.weight >= minWeight)
    const budgeted = afterMin.length > EDGE_BUDGET
      ? [...afterMin].sort((a, b) => b.weight - a.weight).slice(0, EDGE_BUDGET)
      : afterMin

    return { nodes: colouredNodes, links: budgeted.map((l) => ({ ...l })) }
  }, [nodes, links, minWeight])

  // ── Neighbour index ───────────────────────────────────────────────────────────
  const neighborIndex = useMemo(() => {
    const idx: Record<string, Set<string>> = {}
    const titleMap: Record<string, string> = {}
    const typeMap:  Record<string, string> = {}
    const colorMap: Record<string, string> = {}
    const tagsMap:  Record<string, readonly string[]> = {}
    const linkMeta: Record<string, { sharedTags: string[]; weight: number }> = {}

    for (const n of graphData.nodes) {
      titleMap[n.id] = n.title || 'Untitled'
      typeMap[n.id]  = n.type
      colorMap[n.id] = n.color || '#6B7280'
      tagsMap[n.id]  = n.tags
      idx[n.id]      = new Set()
    }
    for (const link of graphData.links) {
      const src = getLinkEndpointId(link.source)
      const tgt = getLinkEndpointId(link.target)
      if (src && tgt) {
        idx[src]?.add(tgt); idx[tgt]?.add(src)
        const key = [src, tgt].sort().join('::')
        linkMeta[key] = { sharedTags: Array.isArray(link.sharedTags) ? [...link.sharedTags] : [], weight: link.weight }
      }
    }
    return { idx, titleMap, typeMap, colorMap, tagsMap, linkMeta }
  }, [graphData])

  const connectedNodeIds = useMemo(() => {
    const ids = new Set<string>()
    for (const link of graphData.links) {
      const src = getLinkEndpointId(link.source)
      const tgt = getLinkEndpointId(link.target)
      if (src) ids.add(src)
      if (tgt) ids.add(tgt)
    }
    return ids
  }, [graphData.links])

  const orphanCount     = graphData.nodes.length - connectedNodeIds.size
  const focusedNeighbors = useMemo(() => focusedNodeId ? neighborIndex.idx[focusedNodeId] ?? new Set<string>() : null, [focusedNodeId, neighborIndex])
  const neighborSetsByNode = useMemo(() => { const m = new Map<string, Set<string>>(); for (const [id, s] of Object.entries(neighborIndex.idx)) m.set(id, s); return m }, [neighborIndex])

  const focusedConnections = useMemo((): ConnectionItem[] => {
    if (!focusedNodeId || !focusedNeighbors) return []
    return Array.from(focusedNeighbors)
      .map((nid) => {
        const key  = [focusedNodeId, nid].sort().join('::')
        const meta = neighborIndex.linkMeta[key]
        return { id: nid, title: neighborIndex.titleMap[nid] || 'Untitled', type: neighborIndex.typeMap[nid] || 'article', color: neighborIndex.colorMap[nid] || '#6B7280', sharedTags: meta?.sharedTags || [], weight: meta?.weight || 1 }
      })
      .sort((a, b) => b.weight - a.weight)
  }, [focusedNodeId, focusedNeighbors, neighborIndex])

  const maxWeight     = useMemo(() => graphData.links.reduce((m, l) => Math.max(m, l.weight), 1), [graphData.links])
  const maxConnections = useMemo(() => graphData.nodes.reduce((m, n) => Math.max(m, n.connections), 1), [graphData.nodes])

  // ── Cluster selection (still using hook — it does BFS flood-fill internally) ──
  const { selectedNodeIds: selectedClusterNodeIds, startSelection, clearSelection: clearClusterSelection, setSelectedNodeIds: restoreClusterSelection } = useClusterSelection({ neighborIndex: neighborIndex.idx })
  const threeRendererRef = useRef<ThreeGraphRendererHandle>(null)

  const handleLongPressNode = useCallback((nodeId: string) => {
    startSelection(nodeId)
    setClusterSheetOpen(true)
  }, [startSelection, setClusterSheetOpen])

  const [clusterSaving, setClusterSaving] = useState(false)
  const [clusterError, setClusterError]   = useState<string | null>(null)

  const handleClusterSave = useCallback(async (name: string, note: string) => {
    setClusterSaving(true); setClusterError(null)
    try {
      await createClusterMutation({ variables: { input: { name, note: note || null, nodeIds: Array.from(selectedClusterNodeIds) } } })
      setClusterSheetOpen(false); clearClusterSelection(); showToast('Cluster saved', 'success')
    } catch (err) {
      setClusterError(err instanceof Error ? err.message : 'Failed to save cluster')
    } finally { setClusterSaving(false) }
  }, [createClusterMutation, selectedClusterNodeIds, clearClusterSelection, showToast, setClusterSheetOpen])

  const handleClusterRestore = useCallback((cluster: { nodeIds: string[] }) => {
    restoreClusterSelection(new Set(cluster.nodeIds))
    if (effectiveRenderer === 'three' && threeRendererRef.current) {
      const positions = cluster.nodeIds
        .map((id) => graphData.nodes.find((n) => n.id === id))
        .filter(Boolean)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((n: any) => ({ x: n.x as number | undefined, y: n.y as number | undefined }))
        .filter((p) => p.x != null && p.y != null) as { x: number; y: number }[]
      if (positions.length > 0) {
        const cx = positions.reduce((s, p) => s + p.x, 0) / positions.length
        const cy = positions.reduce((s, p) => s + p.y, 0) / positions.length
        threeRendererRef.current.frameTo({ x: cx, y: cy }, 200)
      }
    }
  }, [effectiveRenderer, graphData.nodes, restoreClusterSelection])

  // ── Tooltip ───────────────────────────────────────────────────────────────────
  const [hoveredNode, setHoveredNode]       = useState<GraphNode | null>(null)
  const [tooltipPos, setTooltipPos]         = useState<{ x: number; y: number } | null>(null)
  const [connectedNames, setConnectedNames] = useState<string[]>([])
  const cursorPosRef    = useRef<{ x: number; y: number } | null>(null)
  const tooltipRafRef   = useRef<number | null>(null)
  const currentZoomRef  = useRef(1)

  const getConnectedNames = useCallback((nodeId: string) => {
    const neighbors = neighborIndex.idx[nodeId]
    if (!neighbors) return []
    return Array.from(neighbors).slice(0, 5).map((id) => neighborIndex.titleMap[id] || 'Untitled')
  }, [neighborIndex])

  const handleNodeHover = useCallback((node: FGNode | null, _prev: FGNode | null) => {
    if (node) {
      setHoveredNode(node as GraphNode)
      const cursor = cursorPosRef.current
      if (cursor) setTooltipPos({ x: cursor.x, y: cursor.y })
      setConnectedNames(getConnectedNames(node.id))
    } else {
      setHoveredNode(null); setTooltipPos(null); setConnectedNames([])
    }
  }, [getConnectedNames])

  useEffect(() => {
    function handleMouseMove(e: MouseEvent) {
      cursorPosRef.current = { x: e.clientX, y: e.clientY }
      if (!hoveredNode) return
      if (tooltipRafRef.current !== null) return
      tooltipRafRef.current = requestAnimationFrame(() => {
        tooltipRafRef.current = null
        setTooltipPos({ x: e.clientX, y: e.clientY })
      })
    }
    window.addEventListener('mousemove', handleMouseMove)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      if (tooltipRafRef.current !== null) { cancelAnimationFrame(tooltipRafRef.current); tooltipRafRef.current = null }
    }
  }, [hoveredNode])

  // ── d3 forces ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!rendererComponent) return
    let rafId = 0; let cancelled = false
    const apply = () => {
      if (cancelled) return
      const fg = fgRef.current
      if (!fg || typeof fg.d3Force !== 'function') { rafId = requestAnimationFrame(apply); return }
      const CHARGE_FLOOR   = isMobile ? -200 : -300
      const CHARGE_PER_NODE = isMobile ? 0.5 : 0.8
      const CHARGE_BASE    = isMobile ? -100 : -150
      const chargeStrength = Math.min(CHARGE_FLOOR, CHARGE_BASE - nodes.length * CHARGE_PER_NODE)
      fg.d3Force('charge')?.strength(chargeStrength).distanceMax(isMobile ? 400 : 600)
      fg.d3Force('link')?.distance((link: FGLink) => {
        const base = isMobile ? 50 : 80; const spread = isMobile ? 100 : 150
        return base + (1 / (link.weight ?? 1)) * spread
      })
      fg.d3Force('center')?.strength(0.05)
      fg.d3ReheatSimulation?.()
    }
    rafId = requestAnimationFrame(apply)
    return () => { cancelled = true; if (rafId) cancelAnimationFrame(rafId) }
  }, [rendererComponent, isMobile, nodes.length, links.length])

  // ── Engine stop → signal graphMachine ─────────────────────────────────────────
  const handleEngineStop = useCallback(() => {
    graphSend({ type: 'ENGINE_STOPPED' })
    if (layoutKeyRef.current && fgRef.current) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const gd = fgRef.current.graphData?.() as { nodes?: Array<{ id: string; x?: number; y?: number }> } | undefined
      if (Array.isArray(gd?.nodes) && gd.nodes.length > 0) saveLayout(layoutKeyRef.current, gd.nodes)
    }
  }, [graphSend])

  // ── Node interactions — just send events ──────────────────────────────────────
  const handleNodeClick = useCallback((node: FGNode) => {
    if (focusedNodeId === node.id) {
      haptic('medium')
      modalSend({ type: 'OPEN', payload: node.id })
      return
    }
    haptic('light')
    setFocusedNodeId(node.id)
    const fg = fgRef.current
    if (fg) { fg.centerAt(node.x, node.y, 600); fg.zoom(isMobile ? 2 : 2.5, 600) }
  }, [focusedNodeId, isMobile, setFocusedNodeId, modalSend])

  const closeFocus = useCallback(() => {
    setFocusedNodeId(null)
    const fg = fgRef.current
    if (fg) { fg.centerAt(0, 0, 600); fg.zoom(1, 600) }
  }, [setFocusedNodeId])

  const handleBackgroundClick = useCallback(() => { if (focusedNodeId) closeFocus() }, [focusedNodeId, closeFocus])
  const handleZoom = useCallback(({ k }: { k: number }) => { currentZoomRef.current = k }, [])
  const handleNodeClickById = useCallback((id: string) => { const node = graphData.nodes.find((n) => n.id === id); if (node) handleNodeClick(node) }, [graphData.nodes, handleNodeClick])
  const handleNodeHoverById = useCallback((node: GraphNode | null) => { handleNodeHover(node, null) }, [handleNodeHover])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (modalState.matches('open')) { modalSend({ type: 'CLOSE' }) }
        else if (focusedNodeId) { closeFocus() }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [focusedNodeId, modalState, modalSend, closeFocus])

  // ── Filter events → filterMachine ─────────────────────────────────────────────
  const handleMinWeightChange = useCallback((weight: number) => {
    filterSend({ type: 'SET_WEIGHT', weight })
    // Also notify graphMachine that filtering happened (no re-simulate needed)
    graphSend({ type: 'FILTER_CHANGED' })
  }, [filterSend, graphSend])

  const handleReset = useCallback(() => {
    filterSend({ type: 'RESET' })
    setFocusedNodeId(null)
  }, [filterSend, setFocusedNodeId])

  // ── Canvas rendering (display only — no logic) ────────────────────────────────
  const showLabels   = dimensions.width > 400
  const showInitials = true

  const nodeCanvasObject = useCallback((node: FGNode, ctx: CanvasRenderingContext2D) => {
    const x = node.x ?? 0; const y = node.y ?? 0
    const canvas = ctx.canvas; const transform = ctx.getTransform()
    const screenX = x * transform.a + transform.e
    const screenY = y * transform.d + transform.f
    const pad = 60
    if (screenX < -pad || screenX > canvas.width + pad || screenY < -pad || screenY > canvas.height + pad) return

    const connections = node.connections ?? 0
    const color = node.color ?? '#6B7280'
    const type  = node.type  ?? 'article'
    const isOrphan   = !connectedNodeIds.has(node.id)
    const isHovered  = hoveredNode?.id === node.id
    const isFocused  = focusedNodeId === node.id
    const isNeighbor = focusedNeighbors?.has(node.id) ?? false
    const inFocusMode = focusedNodeId !== null

    if (isOrphan && !isHovered) {
      ctx.beginPath(); ctx.arc(x, y, 6, 0, 2 * Math.PI)
      ctx.setLineDash([2, 2])
      ctx.strokeStyle = color; ctx.globalAlpha = inFocusMode ? 0.12 : 0.35; ctx.lineWidth = 1.25; ctx.stroke()
      ctx.setLineDash([]); ctx.globalAlpha = 1
      if (showInitials) {
        ctx.font = FONT_ORPHAN_INITIAL; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.fillStyle = color; ctx.globalAlpha = inFocusMode ? 0.14 : 0.28
        ctx.fillText(TYPE_INITIALS[type] || '?', x, y); ctx.globalAlpha = 1
      }
      return
    }

    const radius = Math.sqrt(Math.max(1, connections)) * 4 + 5
    let alpha: number
    if (inFocusMode) { alpha = (isFocused || isNeighbor) ? 1 : DIM_ALPHA }
    else { alpha = 0.35 + (connections / maxConnections) * 0.65 }
    if (isHovered) alpha = 1

    if (isHovered || isFocused) {
      ctx.beginPath(); ctx.arc(x, y, radius + 6, 0, 2 * Math.PI)
      ctx.fillStyle = color + '22'; ctx.fill()
    }
    ctx.beginPath(); ctx.arc(x, y, radius, 0, 2 * Math.PI)
    ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = 1

    if (showInitials) {
      const initial = TYPE_INITIALS[type] || '?'
      const initialSize = Math.max(8, radius * 0.75)
      ctx.font = `700 ${initialSize}px Inter, system-ui, sans-serif`
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillStyle = '#FFFFFF'; ctx.globalAlpha = alpha * 0.9
      ctx.fillText(initial, x, y); ctx.globalAlpha = 1
    }

    if (showLabels) {
      const title = node.title
      const showLabel = !inFocusMode || isFocused || isNeighbor || isHovered
      if (title && showLabel && alpha > DIM_ALPHA) {
        const prominent = isHovered || isFocused
        const dark = darkModeRef.current
        ctx.font = prominent ? FONT_LABEL_PROMINENT : FONT_LABEL_NORMAL
        ctx.textAlign = 'center'; ctx.textBaseline = 'top'
        ctx.fillStyle = prominent ? (dark ? '#F5EFE5' : '#2D2D2D') : (dark ? '#A8A098' : '#5A5A5A')
        ctx.globalAlpha = prominent ? 1 : Math.max(0.5, alpha * 0.9)
        ctx.fillText(prominent ? truncate(title, 36) : truncate(title, 20), x, y + radius + 3)
        ctx.globalAlpha = 1
      }
    }
  }, [hoveredNode, focusedNodeId, focusedNeighbors, maxConnections, connectedNodeIds, darkModeRef, showInitials, showLabels])

  const linkCanvasObject = useCallback((link: FGLink, ctx: CanvasRenderingContext2D) => {
    const src = link.source; const tgt = link.target
    if (!src || !tgt || src.x == null || tgt.x == null) return
    const srcId = src.id ?? src; const tgtId = tgt.id ?? tgt
    const inFocusMode    = focusedNodeId !== null
    const isFocusedLink  = inFocusMode && (srcId === focusedNodeId || tgtId === focusedNodeId)
    const weight = link.weight ?? 1
    const t = 0.15 + (weight / maxWeight) * 0.45
    let edgeAlpha = t
    if (inFocusMode && !isFocusedLink) edgeAlpha = DIM_ALPHA * 0.5
    if (isFocusedLink) edgeAlpha = Math.max(t, 0.5)

    const sx = src.x; const sy = src.y; const tx = tgt.x; const ty = tgt.y
    const canvas = ctx.canvas; const transform = ctx.getTransform()
    const pad = 20
    const ssx = sx * transform.a + transform.e; const ssy = sy * transform.d + transform.f
    const tsx = tx * transform.a + transform.e; const tsy = ty * transform.d + transform.f
    if ((ssx < -pad && tsx < -pad) || (ssx > canvas.width + pad && tsx > canvas.width + pad) ||
        (ssy < -pad && tsy < -pad) || (ssy > canvas.height + pad && tsy > canvas.height + pad)) return

    const mx = (sx + tx) / 2; const my = (sy + ty) / 2
    const dx = tx - sx; const dy = ty - sy
    const cpx = mx - dy * 0.15; const cpy = my + dx * 0.15

    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(cpx, cpy, tx, ty)
    ctx.strokeStyle = isFocusedLink ? '#8B7355' : EDGE_COLOR
    ctx.globalAlpha = edgeAlpha
    ctx.lineWidth = isFocusedLink ? Math.max(1.5, weight * 1) : Math.max(0.5, weight * 0.8)
    ctx.stroke(); ctx.globalAlpha = 1

    const sharedTags = link.sharedTags
    if (isFocusedLink && sharedTags && sharedTags.length > 0) {
      const lx = (mx + cpx) / 2; const ly = (my + cpy) / 2
      const label = sharedTags.slice(0, 3).join(', ')
      ctx.font = FONT_TAG_LABEL; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      const dark = darkModeRef.current
      const pw = ctx.measureText(label).width + 8; const ph = 14
      ctx.fillStyle = dark ? '#1A1A2E' : '#F7F6F3'; ctx.globalAlpha = 0.9
      ctx.beginPath(); drawRoundedRect(ctx, lx - pw / 2, ly - ph / 2, pw, ph, 4); ctx.fill()
      ctx.fillStyle = dark ? '#C4B5A0' : '#6B5D4F'; ctx.globalAlpha = 1; ctx.fillText(label, lx, ly)
    }
  }, [focusedNodeId, maxWeight, darkModeRef])

  // ── Focused head item for detail panel ────────────────────────────────────────
  const focusedHeadItem: ConnectionItem | null = focusedNodeId ? {
    id: focusedNodeId,
    title: neighborIndex.titleMap[focusedNodeId] || 'Untitled',
    type:  neighborIndex.typeMap[focusedNodeId]  || 'article',
    color: neighborIndex.colorMap[focusedNodeId] || '#6B7280',
    sharedTags: [],
    weight: focusedConnections.length,
  } : null

  const isReady = dimensions.width > 10 && dimensions.height > 10

  // =============================================================================
  // RENDER
  // =============================================================================

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%', height: '100%',
        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
        touchAction: viewMode === 'list' ? 'auto' : (isMobile ? 'manipulation' : 'none'),
      }}
    >
      {/* ── Top-right chrome ──────────────────────────────────────────────────
           Flex row, wraps down on very narrow viewports so the two controls
           never overlap each other. max-w keeps it from pushing into the
           filter panel zone on small screens. z-50 sits above the filter (z-40). */}
      <div className="absolute right-3 top-3 z-50 flex flex-wrap items-center justify-end gap-2 max-w-[calc(100%-1.5rem)]">
        {viewMode === 'graph' && (
          <GraphDimensionToggle value={localDimension} onChange={handleDimensionChange} />
        )}
        <ViewModeToggle
          value={viewMode}
          onChange={setViewMode}
          ariaLabel="Graph page view"
          options={[
            { value: 'graph', label: 'Graph', icon: <Network className="h-4 w-4" /> },
            { value: 'list',  label: 'List',  icon: <Rows3   className="h-4 w-4" /> },
          ]}
        />
      </div>

      {/* ── Ordered loading overlay — driven by graphMachine ── */}
      {showLoadingOverlay && viewMode === 'graph' && (
        <GraphLoadingStage
          phase={graphPhase}
          nodeCount={graphState.context.nodeCount}
          edgeCount={graphState.context.edgeCount}
        />
      )}

      {/* ── No edges hint ─────────────────────────────────────────────────────
           Placed at bottom-left on mobile (above the Clusters button) so it
           doesn't conflict with the top-right chrome or the filter panel.
           On sm+ it sits top-left below the header chrome row. */}
      {viewMode === 'graph' && graphSettled && graphData.links.length === 0 && (
        <div
          className="absolute left-4 bottom-20 sm:bottom-auto sm:top-20 z-40 max-w-[280px] rounded-2xl px-3.5 py-3 text-xs"
          style={{ backgroundColor: 'var(--surface-floating)', border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-sm)', color: 'var(--foreground-muted)' }}
        >
          No shared-tag edges yet. The graph still renders every card, and list
          view stays available as a denser fallback while tags improve.
        </div>
      )}

      {/* ── Main content area ── */}
      {viewMode === 'list' ? (
        <GraphListView nodes={graphData.nodes} links={graphData.links} onCardOpen={(id) => modalSend({ type: 'OPEN', payload: id })} />

      ) : effectiveRenderer === 'webgl' ? (
        <Suspense fallback={<div className="flex items-center justify-center w-full h-full"><Loader2 className="h-8 w-8 animate-spin text-[var(--accent-primary)]" /></div>}>
          <WebGLGraphRenderer
            nodes={graphData.nodes} links={graphData.links}
            dimensions={dimensions} focusedNodeId={focusedNodeId}
            minWeight={minWeight} darkMode={darkModeRef.current}
            onNodeClick={handleNodeClickById} onNodeHover={handleNodeHoverById}
            onEngineStop={handleEngineStop} neighborSetsByNode={neighborSetsByNode}
          />
        </Suspense>

      ) : effectiveRenderer === 'three' ? (
        <Suspense fallback={<div className="flex items-center justify-center w-full h-full"><Loader2 className="h-8 w-8 animate-spin text-[var(--accent-primary)]" /></div>}>
          <ThreeGraphRenderer
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ref={threeRendererRef as any}
            nodes={graphData.nodes} links={graphData.links}
            dimensions={dimensions} focusedNodeId={focusedNodeId}
            minWeight={minWeight} darkMode={darkModeRef.current}
            onNodeClick={handleNodeClickById} onNodeHover={handleNodeHoverById}
            onEngineStop={handleEngineStop} initialTilt={localDimension === '3d' ? 0.5 : 0}
            onLongPressNode={handleLongPressNode}
          />
        </Suspense>

      ) : !isReady || !rendererComponent ? null : (
        /* Canvas renderer — visible only after graphMachine reaches "settled" */
        <div
          className="absolute inset-0"
          style={{
            opacity:       graphSettled ? 1 : 0,
            transition:    graphSettled ? 'opacity 320ms ease' : 'none',
            pointerEvents: graphSettled ? 'auto' : 'none',
          }}
        >
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {(() => { const ForceGraphCanvas = rendererComponent as ComponentType<any>; return (
            <ForceGraphCanvas
              ref={fgRef}
              graphData={graphData}
              width={dimensions.width} height={dimensions.height}
              nodeCanvasObject={nodeCanvasObject}
              nodePointerAreaPaint={(node: FGNode, color: string, ctx: CanvasRenderingContext2D) => {
                const isOrphan = !connectedNodeIds.has(node.id)
                const radius = isOrphan ? 8 : Math.sqrt(Math.max(1, node.connections ?? 1)) * 4 + 8
                ctx.beginPath(); ctx.arc(node.x ?? 0, node.y ?? 0, radius, 0, 2 * Math.PI)
                ctx.fillStyle = color; ctx.fill()
              }}
              linkCanvasObject={linkCanvasObject}
              linkPointerAreaPaint={() => {}}
              enableNodeDrag={isMobile}
              enableZoomInteraction={true}
              enablePanInteraction={true}
              onNodeHover={handleNodeHover}
              onNodeClick={handleNodeClick}
              onBackgroundClick={handleBackgroundClick}
              onZoom={handleZoom}
              onEngineStop={handleEngineStop}
              backgroundColor="#00000000"
              cooldownTicks={hasCachedLayout.current ? 20 : (isMobile ? 100 : 180)}
              d3AlphaDecay={hasCachedLayout.current ? 0.1 : (isMobile ? 0.04 : 0.012)}
              d3VelocityDecay={0.3}
            />
          )})()}
        </div>
      )}

      {/* ── Filter panel ──────────────────────────────────────────────────────
           Sits in the same top-3 row as the chrome but occupies the LEFT
           zone only.  `right-[252px]` leaves a gap for the chrome controls
           (2×44px buttons + 8px gap + 2×12px margins ≈ 240px) plus breathing
           room.  pointer-events-none on the wrapper so only the pill itself
           is interactive. z-40 keeps it below the z-50 chrome. */}
      {viewMode === 'graph' && graphSettled && (
        <div className="absolute left-0 right-[252px] top-3 z-40 flex items-center justify-center pointer-events-none">
          <GraphFilterPanel
            minWeight={minWeight}
            onMinWeightChange={handleMinWeightChange}
            nodeCount={graphData.nodes.length}
            edgeCount={graphData.links.length}
            orphanCount={Math.max(0, orphanCount)}
            onReset={handleReset}
          />
        </div>
      )}

      {/* ── Clusters button ── */}
      {viewMode === 'graph' && graphSettled && (
        <button
          onClick={() => setClusterListSheetOpen(true)}
          className="absolute bottom-6 left-4 z-40 flex items-center gap-1.5 sm:bottom-16 px-3 py-2 rounded-full text-sm font-medium select-none bg-[var(--surface-floating)] border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-hover)] transition-colors"
        >
          <Layers className="h-4 w-4" /> Clusters
        </button>
      )}

      {/* ── Graph detail panel ── */}
      {focusedHeadItem && (
        <GraphDetailPanel
          headItem={focusedHeadItem}
          connections={focusedConnections}
          onClose={closeFocus}
          onCardClick={(id) => modalSend({ type: 'OPEN', payload: id })}
          isMobile={isMobile}
        />
      )}

      {/* ── Tooltip ── */}
      {hoveredNode && tooltipPos && !isMobile && (
        <GraphTooltip
          node={hoveredNode}
          position={tooltipPos}
          connectedNames={connectedNames}
        />
      )}

      {/* ── Card detail modal ── */}
      {selectedCardId && (
        <CardDetailModal
          card={selectedCard}
          loading={cardLoading}
          onClose={() => modalSend({ type: 'CLOSE' })}
          onArchive={handleArchive}
          onDelete={handleDelete}
          onRestore={handleRestore}
        />
      )}

      {/* ── Cluster sheets ── */}
      <ClusterSheet
        open={clusterSheetOpen}
        onClose={() => { setClusterSheetOpen(false); clearClusterSelection() }}
        onSave={handleClusterSave}
        saving={clusterSaving}
        error={clusterError}
        nodeCount={selectedClusterNodeIds.size}
      />
      <ClusterListSheet
        open={clusterListSheetOpen}
        onClose={() => setClusterListSheetOpen(false)}
        onClusterSelect={handleClusterRestore}
      />
    </div>
  )
}
