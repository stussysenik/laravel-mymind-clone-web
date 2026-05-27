/**
 * GraphClient — Force-directed knowledge graph (Inertia port).
 *
 * Architecture:
 *   graphMachine        → owns renderer loading + simulation lifecycle
 *   filterMachine       → debounced minWeight slider
 *   cardOperationMachine → archive / delete / restore with optimistic UI
 *   modalMachine        → card detail open/close with animation guard
 *
 * Components only send Events. They never own logic.
 */

import {
  useState, useEffect, useCallback, useRef, useMemo,
  lazy, Suspense, type ComponentType,
} from 'react'

import { useMachine } from '@xstate/react'
import { Layers, Loader2 } from 'lucide-react'

import CardDetailModal from '@/Components/CardDetailModal'
import { GraphDimensionToggle } from '@/Components/GraphDimensionToggle'
import { GraphFilterPanel } from '@/Components/GraphFilterPanel'
import { GraphDetailPanel } from '@/Components/GraphDetailPanel'
import type { ConnectionItem } from '@/Components/GraphDetailPanel'
import { GraphListView } from '@/Components/GraphListView'
import { GraphLoadingStage } from '@/Components/GraphLoadingStage'
import { GraphTooltip } from '@/Components/GraphTooltip'
import ViewModeToggle from '@/Components/ViewModeToggle'
import { haptic } from '@/lib/haptics'
import type { GraphNode } from '@/lib/graph'
import type { RendererBackend, GraphDimension } from '@/lib/graph-renderer-types'
import type { Card, CardRow } from '@/lib/types'
import { apiGet, apiPost, apiDelete } from '@/lib/apiClient'

import { useGraphStore } from '@/lib/stores/graphStore'
import { graphMachine } from '@/machines/graphMachine'
import { filterMachine } from '@/machines/filterMachine'
import { createModalMachine } from '@/machines/modalMachine'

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
  image: 'I', book: 'B', movie: 'M', product: 'P',
}

const EDGE_COLOR = '#B8AD9E'
const DIM_ALPHA = 0.08
const EDGE_BUDGET = 4_000

const FONT_LABEL_PROMINENT = '600 12px Inter, system-ui, sans-serif'
const FONT_LABEL_NORMAL = '10px Inter, system-ui, sans-serif'
const FONT_ORPHAN_INITIAL = '600 5px Inter, system-ui, sans-serif'
const FONT_TAG_LABEL = '9px Inter, system-ui, sans-serif'

// =============================================================================
// LAZY RENDERERS
// =============================================================================

const ThreeGraphRenderer = lazy(() =>
  import('@/Components/ThreeGraphRenderer').then((m) => ({ default: m.ThreeGraphRenderer }))
)

const WebGLGraphRenderer = lazy(() =>
  import('@/Components/WebGLGraphRenderer').then((m) => ({ default: m.WebGLGraphRenderer }))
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
  ctx.lineTo(x + w - sr, y); ctx.quadraticCurveTo(x + w, y, x + w, y + sr)
  ctx.lineTo(x + w, y + h - sr); ctx.quadraticCurveTo(x + w, y + h, x + w - sr, y + h)
  ctx.lineTo(x + sr, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - sr)
  ctx.lineTo(x, y + sr); ctx.quadraticCurveTo(x, y, x + sr, y)
}

// Row to Card conversion
function fromApiCard(c: Record<string, unknown>): Card {
  return {
    id: c.id as string,
    userId: c.user_id as string || c.userId as string || '',
    type: c.type as Card['type'],
    title: c.title as string | null,
    content: c.content as string | null,
    url: c.url as string | null,
    imageUrl: c.image_url as string | null ?? c.imageUrl as string | null,
    metadata: c.metadata as Card['metadata'] ?? {},
    tags: c.tags as string[] ?? [],
    createdAt: c.created_at as string ?? c.createdAt as string ?? '',
    updatedAt: c.updated_at as string ?? c.updatedAt as string ?? '',
    deletedAt: (c.deleted_at as string | null) ?? (c.deletedAt as string | null) ?? null,
    archivedAt: (c.archived_at as string | null) ?? (c.archivedAt as string | null) ?? null,
  }
}

// =============================================================================
// CARD-DETAIL MODAL MACHINE
// =============================================================================

const cardDetailMachine = createModalMachine(280)

// =============================================================================
// COMPONENT
// =============================================================================

export function GraphClient({
  nodes, links, rendererBackend = 'canvas', graphDimension: serverDimension = '2d',
}: GraphClientProps) {

  // ── Machines ────────────────────────────────────────────────────────────────
  const [graphState, graphSend] = useMachine(graphMachine)
  const [filterState, filterSend] = useMachine(filterMachine)
  const [modalState, modalSend] = useMachine(cardDetailMachine)

  // ── Graph Store ──────────────────────────────────────────────────────────────
  const focusedNodeId = useGraphStore((s) => s.focusedNodeId)
  const darkMode = useGraphStore((s) => s.darkMode)
  const setFocusedNodeId = useGraphStore((s) => s.setFocusedNodeId)
  const setDarkMode = useGraphStore((s) => s.setDarkMode)
  const addToast = useGraphStore((s) => s.addToast)

  // ── Local state ──────────────────────────────────────────────────────────────
  const [localDimension, setLocalDimension] = useState<GraphDimension>(serverDimension)
  useEffect(() => { setLocalDimension(serverDimension) }, [serverDimension])

  const [viewMode, setViewMode] = useState<'graph' | 'list'>(() => {
    try { return (localStorage.getItem('byoa_graph_view_mode') as 'graph' | 'list') || 'graph' }
    catch { return 'graph' }
  })
  const persistViewMode = (mode: 'graph' | 'list') => {
    setViewMode(mode)
    try { localStorage.setItem('byoa_graph_view_mode', mode) } catch { /* noop */ }
  }

  // ── Derived from machines ────────────────────────────────────────────────────
  const minWeight = filterState.context.appliedWeight
  const graphPhase = graphState.value as string
  const rendererComponent = graphState.context.rendererComponent
  const graphSettled = graphState.matches('settled')
  const showLoadingOverlay = !graphState.matches('settled') && !graphState.matches('error')

  // Card detail modal — payload is the card ID
  const selectedCardId = modalState.matches('open') || modalState.matches('closing')
    ? (modalState.context.payload as string | null)
    : null

  // ── Card detail fetch ───────────────────────────────────────────────────────
  const [selectedCard, setSelectedCard] = useState<Card | null>(null)
  const [cardLoading, setCardLoading] = useState(false)

  useEffect(() => {
    if (!selectedCardId) { setSelectedCard(null); return }
    setCardLoading(true)
    apiGet<Record<string, unknown>>(`/api/cards/${selectedCardId}`)
      .then((res) => setSelectedCard(fromApiCard(res.data)))
      .catch(() => setSelectedCard(null))
      .finally(() => setCardLoading(false))
  }, [selectedCardId])

  // ── Card operations via apiClient ───────────────────────────────────────────
  const handleArchive = useCallback(async (cardId: string) => {
    modalSend({ type: 'CLOSE' })
    setFocusedNodeId(null)
    try {
      await apiPost(`/api/cards/${cardId}/archive`)
      addToast({ id: crypto.randomUUID(), message: 'Card archived', variant: 'success' })
    } catch {
      addToast({ id: crypto.randomUUID(), message: 'Failed to archive', variant: 'error' })
    }
  }, [modalSend, setFocusedNodeId, addToast])

  const handleDelete = useCallback(async (cardId: string) => {
    modalSend({ type: 'CLOSE' })
    setFocusedNodeId(null)
    try {
      await apiDelete(`/api/cards/${cardId}`)
      addToast({ id: crypto.randomUUID(), message: 'Card moved to trash', variant: 'info' })
    } catch {
      addToast({ id: crypto.randomUUID(), message: 'Failed to delete', variant: 'error' })
    }
  }, [modalSend, setFocusedNodeId, addToast])

  const handleRestore = useCallback(async (cardId: string) => {
    modalSend({ type: 'CLOSE' })
    try {
      await apiPost(`/api/cards/${cardId}/restore`)
      addToast({ id: crypto.randomUUID(), message: 'Card restored', variant: 'success' })
    } catch {
      addToast({ id: crypto.randomUUID(), message: 'Failed to restore', variant: 'error' })
    }
  }, [modalSend, addToast])

  const handleUnarchive = useCallback(async (cardId: string) => {
    modalSend({ type: 'CLOSE' })
    try {
      await apiPost(`/api/cards/${cardId}/unarchive`)
      addToast({ id: crypto.randomUUID(), message: 'Card unarchived', variant: 'success' })
    } catch {
      addToast({ id: crypto.randomUUID(), message: 'Failed to unarchive', variant: 'error' })
    }
  }, [modalSend, addToast])

  // ── Dimension toggle ──────────────────────────────────────────────────────────
  const handleDimensionChange = useCallback((next: GraphDimension) => {
    if (next === localDimension) return
    setLocalDimension(next)
  }, [localDimension])

  const effectiveRenderer: RendererBackend = localDimension === '3d'
    ? 'three'
    : (rendererBackend === 'three' ? 'canvas' : rendererBackend)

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
    setDarkMode(darkModeRef.current)
    mql.addEventListener('change', handler)
    return () => mql.removeEventListener('change', handler)
  }, [setDarkMode])

  // ── Dimensions + resize ───────────────────────────────────────────────────────
  const containerRef = useRef<HTMLDivElement>(null)
  const fgRef = useRef<FGNode>(null)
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

  // ── Signal graphMachine once data arrives ────────────────────────────────────
  useEffect(() => {
    if (nodes.length === 0) {
      graphSend({ type: 'DATA_EMPTY' })
    } else {
      graphSend({ type: 'DATA_READY', nodeCount: nodes.length, edgeCount: links.length })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // intentionally once

  // ── Error → switch to list view ───────────────────────────────────────────────
  useEffect(() => {
    if (graphState.matches('error') && viewMode === 'graph') persistViewMode('list')
  }, [graphState, viewMode])

  // ── Layout cache ──────────────────────────────────────────────────────────────
  const layoutKeyRef = useRef<string>('')
  const hasCachedLayout = useRef(false)

  // ── Graph data + filtering ────────────────────────────────────────────────────
  const graphData = useMemo(() => {
    const key = graphLayoutKey(nodes.map((n) => n.id))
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
    const typeMap: Record<string, string> = {}
    const colorMap: Record<string, string> = {}
    const tagsMap: Record<string, readonly string[]> = {}
    const linkMeta: Record<string, { sharedTags: string[]; weight: number }> = {}

    for (const n of graphData.nodes) {
      titleMap[n.id] = n.title || 'Untitled'
      typeMap[n.id] = n.type
      colorMap[n.id] = n.color || '#6B7280'
      tagsMap[n.id] = n.tags
      idx[n.id] = new Set()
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

  const orphanCount = graphData.nodes.length - connectedNodeIds.size
  const focusedNeighbors = useMemo(() => focusedNodeId ? neighborIndex.idx[focusedNodeId] ?? new Set<string>() : null, [focusedNodeId, neighborIndex])
  const neighborSetsByNode = useMemo(() => { const m = new Map<string, Set<string>>(); for (const [id, s] of Object.entries(neighborIndex.idx)) m.set(id, s); return m }, [neighborIndex])

  const focusedConnections = useMemo((): ConnectionItem[] => {
    if (!focusedNodeId || !focusedNeighbors) return []
    return Array.from(focusedNeighbors)
      .map((nid) => {
        const key = [focusedNodeId, nid].sort().join('::')
        const meta = neighborIndex.linkMeta[key]
        return {
          id: nid,
          title: neighborIndex.titleMap[nid] || 'Untitled',
          type: neighborIndex.typeMap[nid] || 'article',
          color: neighborIndex.colorMap[nid] || '#6B7280',
          sharedTags: meta?.sharedTags || [],
          weight: meta?.weight || 1,
        }
      })
      .sort((a, b) => b.weight - a.weight)
  }, [focusedNodeId, focusedNeighbors, neighborIndex])

  const maxWeight = useMemo(() => graphData.links.reduce((m, l) => Math.max(m, l.weight), 1), [graphData.links])
  const maxConnections = useMemo(() => graphData.nodes.reduce((m, n) => Math.max(m, n.connections), 1), [graphData.nodes])

  // ── Tooltip ───────────────────────────────────────────────────────────────────
  const [hoveredNode, setHoveredNode] = useState<GraphNode | null>(null)
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null)
  const [connectedNames, setConnectedNames] = useState<string[]>([])
  const cursorPosRef = useRef<{ x: number; y: number } | null>(null)
  const tooltipRafRef = useRef<number | null>(null)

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
      const CHARGE_FLOOR = isMobile ? -200 : -300
      const CHARGE_PER_NODE = isMobile ? 0.5 : 0.8
      const CHARGE_BASE = isMobile ? -100 : -150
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
      const gd = fgRef.current.graphData?.() as { nodes?: Array<{ id: string; x?: number; y?: number }> } | undefined
      if (Array.isArray(gd?.nodes) && gd.nodes.length > 0) saveLayout(layoutKeyRef.current, gd.nodes)
    }
  }, [graphSend])

  // ── Node interactions ─────────────────────────────────────────────────────────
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
    graphSend({ type: 'FILTER_CHANGED' })
  }, [filterSend, graphSend])

  const handleReset = useCallback(() => {
    filterSend({ type: 'RESET' })
    setFocusedNodeId(null)
  }, [filterSend, setFocusedNodeId])

  // ── Canvas rendering ─────────────────────────────────────────────────────────
  const showLabels = dimensions.width > 400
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
    const type = node.type ?? 'article'
    const isOrphan = !connectedNodeIds.has(node.id)
    const isHovered = hoveredNode?.id === node.id
    const isFocused = focusedNodeId === node.id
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
    const inFocusMode = focusedNodeId !== null
    const isFocusedLink = inFocusMode && (srcId === focusedNodeId || tgtId === focusedNodeId)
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
    type: neighborIndex.typeMap[focusedNodeId] || 'article',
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
      {/* Top-right chrome */}
      <div className="absolute right-3 top-3 z-50 flex flex-wrap items-center justify-end gap-2 max-w-[calc(100%-1.5rem)]">
        {viewMode === 'graph' && (
          <GraphDimensionToggle value={localDimension} onChange={handleDimensionChange} />
        )}
        <ViewModeToggle mode={viewMode} onChange={persistViewMode} />
      </div>

      {/* Loading overlay */}
      {showLoadingOverlay && viewMode === 'graph' && localDimension !== '3d' && (
        <GraphLoadingStage
          phase={graphPhase}
          nodeCount={graphState.context.nodeCount}
          edgeCount={graphState.context.edgeCount}
        />
      )}

      {/* No edges hint */}
      {viewMode === 'graph' && (graphSettled || localDimension === '3d') && graphData.links.length === 0 && (
        <div
          className="absolute left-4 bottom-20 sm:bottom-auto sm:top-20 z-40 max-w-[280px] rounded-2xl px-3.5 py-3 text-xs"
          style={{ backgroundColor: 'var(--surface-floating)', border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-sm)', color: 'var(--foreground-muted)' }}
        >
          No shared-tag edges yet. The graph still renders every card, and list
          view stays available as a denser fallback while tags improve.
        </div>
      )}

      {/* Main content */}
      {viewMode === 'list' ? (
        <GraphListView nodes={graphData.nodes} links={graphData.links} onCardOpen={(id) => modalSend({ type: 'OPEN', payload: id })} />

      ) : localDimension === '3d' && isReady ? (
        <Suspense fallback={
          <div className="absolute inset-0 flex items-center justify-center" style={{ backgroundColor: 'var(--background)' }}>
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-8 w-8 animate-spin" style={{ color: 'var(--accent-primary)' }} />
              <p className="text-sm" style={{ color: 'var(--foreground-muted)' }}>Loading 3D renderer...</p>
            </div>
          </div>
        }>
          <ThreeGraphRenderer
            nodes={graphData.nodes}
            links={graphData.links}
            dimensions={{ width: dimensions.width, height: dimensions.height }}
            focusedNodeId={focusedNodeId}
            minWeight={minWeight}
            darkMode={darkMode}
            onNodeClick={(id) => handleNodeClickById(id)}
            onNodeHover={handleNodeHoverById}
            onEngineStop={handleEngineStop}
          />
        </Suspense>

      ) : !isReady || !rendererComponent ? null : (
        <div
          className="absolute inset-0"
          style={{
            opacity: graphSettled ? 1 : 0,
            transition: graphSettled ? 'opacity 320ms ease' : 'none',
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
              onEngineStop={handleEngineStop}
              backgroundColor="#00000000"
              cooldownTicks={hasCachedLayout.current ? 20 : (isMobile ? 100 : 180)}
              d3AlphaDecay={hasCachedLayout.current ? 0.1 : (isMobile ? 0.04 : 0.012)}
              d3VelocityDecay={0.3}
            />
          )})()}
        </div>
      )}

      {/* Filter panel */}
      {viewMode === 'graph' && (graphSettled || localDimension === '3d') && (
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

      {/* Clusters button */}
      {viewMode === 'graph' && (graphSettled || localDimension === '3d') && (
        <button
          className="absolute bottom-6 left-4 z-40 flex items-center gap-1.5 sm:bottom-16 px-3 py-2 rounded-full text-sm font-medium select-none bg-[var(--surface-floating)] border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-hover)] transition-colors opacity-40 cursor-not-allowed"
          disabled
        >
          <Layers className="h-4 w-4" /> Clusters (coming soon)
        </button>
      )}

      {/* Graph detail panel */}
      {focusedHeadItem && (
        <GraphDetailPanel
          headItem={focusedHeadItem}
          connections={focusedConnections}
          onClose={closeFocus}
          onCardClick={(id) => modalSend({ type: 'OPEN', payload: id })}
          isMobile={isMobile}
        />
      )}

      {/* Tooltip */}
      {hoveredNode && tooltipPos && !isMobile && (
        <GraphTooltip
          node={hoveredNode}
          position={tooltipPos}
          connectedNames={connectedNames}
        />
      )}

      {/* Card detail modal */}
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
    </div>
  )
}
