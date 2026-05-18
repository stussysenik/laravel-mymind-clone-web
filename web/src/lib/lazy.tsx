// =============================================================================
// BYOA — Lazy Loading Infrastructure
//
// Code-split platform card renderers and graph backends with Suspense
// boundaries. Every lazy component gets a matching ghost skeleton fallback.
//
// Cold Start Optimizations:
//  - Prefetch frequently-used renderers on initial idle callback
//  - IntersectionObserver triggers preload when cards scroll into view
//  - Ghost fallbacks match exact card dimensions to prevent layout shift
//  - Priority flags ensure above-fold content loads first
// =============================================================================

import React, { Suspense, useEffect, useRef, type ComponentType, type FC } from 'react'
import type { CardType } from 'src/lib/types'

// =============================================================================
// Preload Registry — prevent duplicate prefetches
// =============================================================================

const preloadedRenderers = new Set<string>()
const preloadingRenderers = new Set<string>()

function prefetchImport(loader: () => Promise<unknown>, key: string): void {
  if (preloadedRenderers.has(key) || preloadingRenderers.has(key)) return
  preloadingRenderers.add(key)
  loader()
    .then(() => preloadedRenderers.add(key))
    .finally(() => preloadingRenderers.delete(key))
}

// =============================================================================
// Lazy Card Renderer — code-split by card type
// =============================================================================

const cardRendererLoaders: Record<string, () => Promise<{ default: ComponentType<{ cardId: string }> }>> = {
  twitter: () => import('src/components/cards/TwitterCard'),
  instagram: () => import('src/components/cards/InstagramCard'),
  youtube: () => import('src/components/cards/YouTubeCard'),
  reddit: () => import('src/components/cards/RedditCard'),
  movie: () => import('src/components/cards/MovieCard'),
  letterboxd: () => import('src/components/cards/LetterboxdCard'),
  goodreads: () => import('src/components/cards/GoodreadsCard'),
  amazon: () => import('src/components/cards/AmazonCard'),
  storygraph: () => import('src/components/cards/StoryGraphCard'),
}

const TYPE_TO_RENDERER: Partial<Record<CardType, string>> = {
  social: 'twitter',
  video: 'youtube',
  movie: 'movie',
  product: 'amazon',
  book: 'goodreads',
}

/** Resolve a renderer key from type + platform without side effects. */
function resolveRendererKey(type: CardType, platform?: string): string | null {
  if (platform) {
    const key = platform.toLowerCase()
    if (cardRendererLoaders[key]) return key
  }
  const key = TYPE_TO_RENDERER[type]
  if (key && cardRendererLoaders[key]) return key
  return null
}

/**
 * Lazy-load a platform-specific card renderer.
 * Falls back to the generic FeedCardVisual if no specialized renderer exists.
 */
export function lazyCardRenderer(
  type: CardType,
  platform?: string,
): React.LazyExoticComponent<ComponentType<{ cardId: string }>> | null {
  const key = resolveRendererKey(type, platform)
  if (!key) return null
  const loader = cardRendererLoaders[key]
  return React.lazy(loader)
}

// =============================================================================
// Cold Start Prefetch — fire on first idle callback
// =============================================================================
// Preloads the most commonly used platform renderers so they're available
// when the user opens a card. Avoids loading all to keep bundle lean.

let coldStartPrefetched = false

export function prefetchCommonRenderers(): void {
  if (coldStartPrefetched) return
  coldStartPrefetched = true

  const schedule = () => {
    // Phase 1: most common platforms (twitter, youtube, website)
    for (const key of ['twitter', 'youtube', 'amazon', 'goodreads']) {
      prefetchImport(cardRendererLoaders[key], `card:${key}`)
    }
    // Phase 2: less common
    setTimeout(() => {
      for (const key of ['instagram', 'reddit', 'movie', 'letterboxd', 'storygraph']) {
        prefetchImport(cardRendererLoaders[key], `card:${key}`)
      }
    }, 2000)
  }

  if (typeof requestIdleCallback !== 'undefined') {
    requestIdleCallback(schedule, { timeout: 2000 })
  } else {
    setTimeout(schedule, 300)
  }
}

/**
 * Prefetch a specific card renderer by type + platform.
 * Call this on hover/focus of a card to preload its renderer before click.
 */
export function prefetchCardRenderer(type: CardType, platform?: string): void {
  const key = resolveRendererKey(type, platform)
  if (!key) return
  prefetchImport(cardRendererLoaders[key], `card:${key}`)
}

// =============================================================================
// Visibility Preloader — IntersectionObserver-based prefetch
// =============================================================================
// When a card enters the viewport, preload its renderer.
// Uses the existING IntersectionObserver API.

let visibilityObserver: IntersectionObserver | null = null

function ensureVisibilityObserver(): IntersectionObserver {
  if (!visibilityObserver) {
    visibilityObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const type = (entry.target as HTMLElement).dataset.cardType as
              | CardType
              | undefined
            const platform = (entry.target as HTMLElement).dataset.cardPlatform
            if (type) prefetchCardRenderer(type, platform)
            visibilityObserver?.unobserve(entry.target)
          }
        }
      },
      { rootMargin: '200px' },
    )
  }
  return visibilityObserver
}

/**
 * Hook: observe a card element and preload its renderer when near viewport.
 */
export function useCardPrefetch(type: CardType, platform?: string) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.dataset.cardType = type
    if (platform) el.dataset.cardPlatform = platform
    const observer = ensureVisibilityObserver()
    observer.observe(el)
    return () => observer.unobserve(el)
  }, [type, platform])

  return ref
}

// =============================================================================
// Ghost Skeleton — dual-rhythm shimmer during lazy load
// =============================================================================
// Layer 1 (Main Wait): ghost-breathe opacity pulse — the "waiting" rhythm
// Layer 2 (Stepping): ghost-sweep shimmer — the "processing" rhythm
// Both GPU-bound (opacity + transform only)

const CardGhost: FC<{
  height?: number
  width?: string
  aspectRatio?: number
}> = ({ height = 200, width = '100%', aspectRatio }) => (
  <div
    className="ghost-skeleton ghost-shimmer"
    style={{
      width,
      height: aspectRatio ? undefined : height,
      aspectRatio: aspectRatio ?? undefined,
      borderRadius: 12,
      backgroundColor: 'var(--shimmer-base)',
      contain: 'layout style paint',
    }}
    aria-hidden="true"
  />
)

// =============================================================================
// Lazy Card Shell — Suspense boundary with ghost fallback
// =============================================================================

interface LazyCardShellProps {
  readonly cardId: string
  readonly type: CardType
  readonly platform?: string
  readonly fallbackHeight?: number
  /** Set true for above-fold (first 6-8) cards to skip lazy wrappers */
  readonly priority?: boolean
}

export const LazyCardShell: FC<LazyCardShellProps> = ({
  cardId,
  type,
  platform,
  fallbackHeight = 200,
  priority = false,
}) => {
  const CardRenderer = lazyCardRenderer(type, platform)

  // Prefetch on mount
  useEffect(() => {
    if (type && !priority) prefetchCardRenderer(type, platform)
  }, [type, platform, priority])

  if (!CardRenderer) {
    return null
  }

  // Priority cards: skip lazy — render synchronously (no Suspense delay)
  if (priority) {
    return (
      <ErrorBoundary fallback={<CardGhost height={fallbackHeight} />}>
        <CardRenderer cardId={cardId} />
      </ErrorBoundary>
    )
  }

  return (
    <ErrorBoundary fallback={<CardGhost height={fallbackHeight} />}>
      <Suspense fallback={<CardGhost height={fallbackHeight} />}>
        <CardRenderer cardId={cardId} />
      </Suspense>
    </ErrorBoundary>
  )
}

// =============================================================================
// Lazy Graph Backend — code-split by renderer type
// =============================================================================

export type GraphRenderer = 'canvas' | 'webgl' | 'three'

const graphBackendLoaders: Record<GraphRenderer, () => Promise<{ default: ComponentType<Record<string, unknown>> }>> = {
  canvas: () => import('src/components/GraphClient/GraphClient'),
  webgl: () => import('src/components/WebGLGraphRenderer/WebGLGraphRenderer'),
  three: () => import('src/components/ThreeGraphRenderer/ThreeGraphRenderer'),
}

const GRAPH_SHIM = (
  <div
    style={{
      width: '100%',
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--bg-base)',
    }}
  >
    <div
      className="stepping-ring"
      style={{
        position: 'absolute',
        width: 48,
        height: 48,
        borderRadius: '50%',
        border: '2px solid var(--accent-primary)',
        opacity: 0.3,
      }}
    />
    <div
      style={{
        width: 48,
        height: 48,
        border: '3px solid var(--shimmer-base)',
        borderTopColor: 'var(--accent-primary)',
        borderRadius: '50%',
        animation: 'spin 0.8s linear infinite',
      }}
    />
  </div>
)

export function lazyGraphBackend(backend: GraphRenderer) {
  return React.lazy(graphBackendLoaders[backend])
}

export const LazyGraphShell: FC<{ backend: GraphRenderer; props: Record<string, unknown> }> = ({
  backend,
  props,
}) => {
  const GraphComponent = lazyGraphBackend(backend)

  return (
    <ErrorBoundary fallback={GRAPH_SHIM}>
      <Suspense fallback={GRAPH_SHIM}>
        <GraphComponent {...props} />
      </Suspense>
    </ErrorBoundary>
  )
}

// =============================================================================
// Graph Backend Prefetch — preload alternate backends on idle
// =============================================================================

let graphBackendsPrefetched = false

export function prefetchGraphBackends(): void {
  if (graphBackendsPrefetched) return
  graphBackendsPrefetched = true

  if (typeof requestIdleCallback !== 'undefined') {
    requestIdleCallback(
      () => {
        for (const [key, loader] of Object.entries(graphBackendLoaders)) {
          prefetchImport(loader as () => Promise<unknown>, `graph:${key}`)
        }
      },
      { timeout: 3000 },
    )
  }
}

// =============================================================================
// Error Boundary — catch lazy load failures
// =============================================================================

interface ErrorBoundaryProps {
  readonly children: React.ReactNode
  readonly fallback: React.ReactNode
}

interface ErrorBoundaryState {
  readonly hasError: boolean
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  override render() {
    if (this.state.hasError) {
      return this.props.fallback
    }
    return this.props.children
  }
}
