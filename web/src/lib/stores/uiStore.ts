import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type { Card } from 'src/lib/types'

// =============================================================================
// Zustand UI Store — Lightweight reactive state for UI-level concerns
// =============================================================================
// Separates UI state from the XState feed machine (which handles data/network).
// Zustand handles presentation: what's selected, what's hidden, what's visible.
// =============================================================================

// ---------------------------------------------------------------------------
// Feed Card Record (mirror of FeedCellShared.FeedCardRecord)
// ---------------------------------------------------------------------------

export interface FeedCardRecord {
  id: string
  userId?: string | null
  type: string
  title?: string | null
  content?: string | null
  url?: string | null
  imageUrl?: string | null
  metadata?: Record<string, unknown>
  tags?: string[]
  createdAt: string
  updatedAt?: string | null
  archivedAt?: string | null
  deletedAt?: string | null
}

// ---------------------------------------------------------------------------
// Store Shape
// ---------------------------------------------------------------------------

interface UIState {
  // Selected card for detail modal
  readonly selectedCard: Card | null
  readonly selectedCardId: string | null

  // Optimistic card removal (hide immediately, roll back on error)
  readonly hiddenCardIds: ReadonlySet<string>

  // Optimistically added cards (before server confirms)
  readonly optimisticCards: FeedCardRecord[]

  // Live enrichment updates streamed from Supabase realtime
  readonly liveCards: Readonly<Record<string, FeedCardRecord>>

  // Scroll position tracking
  readonly scrollY: number

  // Card size factor (user preference, default 1)
  readonly cardSizeFactor: number

  // Actions
  readonly selectCard: (card: Card | null) => void
  readonly hideCards: (ids: string[]) => void
  readonly unhideCard: (id: string) => void
  readonly addOptimisticCard: (card: FeedCardRecord) => void
  readonly removeOptimisticCard: (id: string) => void
  readonly clearOptimisticCards: () => void
  readonly upsertLiveCard: (card: FeedCardRecord) => void
  readonly mergeLiveCards: (cards: Record<string, FeedCardRecord>) => void
  readonly setScrollY: (y: number) => void
  readonly setCardSizeFactor: (factor: number) => void
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function mergeFeedCardRecord(
  base: FeedCardRecord,
  patch: Partial<FeedCardRecord>,
): FeedCardRecord {
  return {
    ...base,
    ...patch,
    metadata: {
      ...((base.metadata ?? {}) as Record<string, unknown>),
      ...((patch.metadata ?? {}) as Record<string, unknown>),
    },
    tags: patch.tags ?? base.tags ?? [],
  }
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useUIStore = create<UIState>()(
  subscribeWithSelector((set, get) => ({
    selectedCard: null,
    selectedCardId: null,
    hiddenCardIds: new Set<string>(),
    optimisticCards: [],
    liveCards: {},
    scrollY: 0,
    cardSizeFactor: 1,

    // === Card Selection ===

    selectCard: (card) =>
      set({
        selectedCard: card,
        selectedCardId: card?.id ?? null,
      }),

    // === Optimistic Removal ===

    hideCards: (ids) =>
      set((state) => {
        const next = new Set(state.hiddenCardIds)
        for (const id of ids) next.add(id)
        return { hiddenCardIds: next }
      }),

    unhideCard: (id) =>
      set((state) => {
        const next = new Set(state.hiddenCardIds)
        next.delete(id)
        return { hiddenCardIds: next }
      }),

    // === Optimistic Addition ===

    addOptimisticCard: (card) =>
      set((state) => {
        const filtered = state.optimisticCards.filter((c) => c.id !== card.id)
        return { optimisticCards: [card, ...filtered] }
      }),

    removeOptimisticCard: (id) =>
      set((state) => ({
        optimisticCards: state.optimisticCards.filter((c) => c.id !== id),
      })),

    clearOptimisticCards: () => set({ optimisticCards: [] }),

    // === Live Enrichment Updates ===

    upsertLiveCard: (card) =>
      set((state) => {
        const liveCards = { ...state.liveCards, [card.id]: card }
        const optimisticCards = state.optimisticCards.map((c) =>
          c.id === card.id ? mergeFeedCardRecord(c, card) : c,
        )
        const selectedCard =
          state.selectedCard?.id === card.id
            ? ({
                ...state.selectedCard,
                metadata: {
                  ...state.selectedCard.metadata,
                  ...((card.metadata as Record<string, unknown>) ?? {}),
                },
                tags: card.tags ?? state.selectedCard.tags ?? [],
                title: card.title ?? state.selectedCard.title,
                content: card.content ?? state.selectedCard.content,
              } as Card)
            : state.selectedCard

        return { liveCards, optimisticCards, selectedCard }
      }),

    mergeLiveCards: (cards) =>
      set((state) => ({
        liveCards: { ...state.liveCards, ...cards },
      })),

    // === Scroll ===

    setScrollY: (y) => set({ scrollY: y }),

    // === Card Size Factor ===

    setCardSizeFactor: (factor) => set({ cardSizeFactor: factor }),
  })),
)

// ---------------------------------------------------------------------------
// Derived Selectors
// ---------------------------------------------------------------------------

export function selectVisibleCards(
  cards: FeedCardRecord[],
  hiddenIds: ReadonlySet<string>,
  optimisticCards: FeedCardRecord[],
  liveCards: Readonly<Record<string, FeedCardRecord>>,
  mode: 'DEFAULT' | 'ARCHIVE' | 'TRASH' = 'DEFAULT',
): FeedCardRecord[] {
  const merged = [
    ...optimisticCards
      .filter((oc) => !cards.some((sc) => sc.id === oc.id))
      .map((c) =>
        liveCards[c.id]
          ? mergeFeedCardRecord(c, liveCards[c.id])
          : c,
      ),
    ...cards.map((c) =>
      liveCards[c.id]
        ? mergeFeedCardRecord(c, liveCards[c.id])
        : c,
    ),
  ]
  return merged.filter(
    (card) =>
      !hiddenIds.has(card.id) &&
      (mode === 'ARCHIVE' || !card.archivedAt) &&
      (mode === 'TRASH' || !card.deletedAt),
  )
}

// ---------------------------------------------------------------------------
// Subscriptions (for non-React consumers)
// ---------------------------------------------------------------------------

export function subscribeToCardSelection(
  callback: (cardId: string | null) => void,
): () => void {
  return useUIStore.subscribe(
    (state) => state.selectedCardId,
    (selectedCardId, previous) => {
      if (selectedCardId !== previous) {
        callback(selectedCardId)
      }
    },
    { fireImmediately: false },
  )
}

export function subscribeToHiddenCards(
  callback: (hiddenCardIds: ReadonlySet<string>) => void,
): () => void {
  return useUIStore.subscribe(
    (state) => state.hiddenCardIds,
    callback,
    { fireImmediately: false },
  )
}
