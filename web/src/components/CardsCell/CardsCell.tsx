import {
  useCallback,
  useEffect,
  useMemo,
  type KeyboardEvent,
} from 'react'

import type { CardsQuery, CardsQueryVariables } from 'types/graphql'

import {
  type CellFailureProps,
  type CellSuccessProps,
  useMutation,
} from '@redwoodjs/web'

import { CardDetailModal } from 'src/components/CardDetailModal/CardDetailModal'
import {
  FeedCardBody,
  FeedCardVisual,
  toFeedCard,
  type FeedCardRecord,
} from 'src/components/FeedCellShared/FeedCellShared'
import { anyCardMutation$, emit } from 'src/lib/eventStream'
import {
  mergeFeedCardRecord,
  useRealtimeCardUpdates,
} from 'src/lib/realtimeCards'
import {
  selectVisibleCards,
  useUIStore,
  type FeedCardRecord as StoreFeedCardRecord,
} from 'src/lib/stores/uiStore'
import type { Card } from 'src/lib/types'

export const QUERY = gql`
  query CardsQuery($page: Int!, $pageSize: Int!, $mode: CardMode!) {
    cards(page: $page, pageSize: $pageSize, mode: $mode) {
      cards {
        id
        userId
        type
        title
        content
        url
        imageUrl
        metadata
        tags
        createdAt
        updatedAt
        archivedAt
        deletedAt
      }
      total
      page
      pageSize
      hasMore
    }
  }
`

const ARCHIVE_CARD_MUTATION = gql`
  mutation ArchiveCardMutation($id: String!) {
    archiveCard(id: $id) {
      id
      archivedAt
    }
  }
`

/**
 * Loading skeleton — masonry layout with dual-rhythm ghost shimmer.
 */
export const Loading = () => {
  const heights = [180, 260, 160, 300, 200, 240, 280, 190]
  return (
    <div className="px-4 py-6" style={{ maxWidth: 1200, margin: '0 auto' }}>
      <div className="masonry-grid">
        {heights.map((h) => (
          <div key={h} className="masonry-item">
            <div
              className="ghost-skeleton ghost-shimmer"
              style={{
                height: h,
                borderRadius: 12,
                backgroundColor: 'var(--shimmer-base)',
                contain: 'layout style paint',
              }}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

export const Empty = ({ mode }: { mode?: string }) => (
  <div
    className="flex flex-col items-center justify-center px-4 py-32"
    style={{ minHeight: '60vh' }}
  >
    {mode === 'ARCHIVE' ? (
      <>
        <p
          className="font-serif text-2xl italic"
          style={{ color: 'var(--foreground-muted)' }}
        >
          No archived cards
        </p>
        <p className="mt-2 text-sm" style={{ color: 'var(--foreground-muted)' }}>
          Cards you archive will appear here.
        </p>
      </>
    ) : mode === 'TRASH' ? (
      <>
        <p
          className="font-serif text-2xl italic"
          style={{ color: 'var(--foreground-muted)' }}
        >
          Trash is empty
        </p>
        <p className="mt-2 text-sm" style={{ color: 'var(--foreground-muted)' }}>
          Deleted cards will appear here for 30 days before permanent removal.
        </p>
      </>
    ) : (
      <>
        <p
          className="font-serif text-2xl italic"
          style={{ color: 'var(--foreground-muted)' }}
        >
          Your mind, organized
        </p>
        <p className="mt-2 text-sm" style={{ color: 'var(--foreground-muted)' }}>
          Save anything — articles, images, notes, tweets.
        </p>
      </>
    )}
  </div>
)

export const Failure = ({ error }: CellFailureProps) => (
  <div
    className="px-4 py-20 text-center"
    style={{ color: 'var(--foreground-muted)' }}
  >
    <p className="text-sm">Error loading cards: {error?.message}</p>
  </div>
)

// =============================================================================
// Zustand selectors — subscribe to individual slices for optimal re-renders
// =============================================================================

const selSelectedCard = (s: ReturnType<typeof useUIStore.getState>) => s.selectedCard
const selSelectedCardId = (s: ReturnType<typeof useUIStore.getState>) => s.selectedCardId
const selHiddenCardIds = (s: ReturnType<typeof useUIStore.getState>) => s.hiddenCardIds
const selOptimisticCards = (s: ReturnType<typeof useUIStore.getState>) => s.optimisticCards
const selLiveCards = (s: ReturnType<typeof useUIStore.getState>) => s.liveCards

const selSelectCard = (s: ReturnType<typeof useUIStore.getState>) => s.selectCard
const selHideCards = (s: ReturnType<typeof useUIStore.getState>) => s.hideCards
const selUnhideCard = (s: ReturnType<typeof useUIStore.getState>) => s.unhideCard
const selAddOptimisticCard = (s: ReturnType<typeof useUIStore.getState>) => s.addOptimisticCard
const selClearOptimisticCards = (s: ReturnType<typeof useUIStore.getState>) => s.clearOptimisticCards
const selUpsertLiveCard = (s: ReturnType<typeof useUIStore.getState>) => s.upsertLiveCard

export const Success = ({
  cards: data,
  mode = 'DEFAULT',
  onNextPage,
  onPrevPage,
}: CellSuccessProps<CardsQuery, CardsQueryVariables> & {
  onNextPage?: () => void
  onPrevPage?: () => void
  mode?: string
}) => {
  const { cards, total, page, pageSize, hasMore } = data
  const [archiveCardMutation] = useMutation(ARCHIVE_CARD_MUTATION)

  // Zustand UI state — individual selectors prevent full-store re-renders
  const selectedCard = useUIStore(selSelectedCard)
  const hiddenCardIds = useUIStore(selHiddenCardIds)
  const optimisticCards = useUIStore(selOptimisticCards)
  const liveCards = useUIStore(selLiveCards)
  const selectCard = useUIStore(selSelectCard)
  const hideCards = useUIStore(selHideCards)
  const unhideCard = useUIStore(selUnhideCard)
  const addOptimisticCard = useUIStore(selAddOptimisticCard)
  const clearOptimisticCards = useUIStore(selClearOptimisticCards)
  const upsertLiveCard = useUIStore(selUpsertLiveCard)

  // Derived visible cards via Zustand utility
  const _mode = mode as 'DEFAULT' | 'ARCHIVE' | 'TRASH'
  const visibleCards = useMemo(
    () =>
      selectVisibleCards(
        cards as unknown as StoreFeedCardRecord[],
        hiddenCardIds,
        optimisticCards as StoreFeedCardRecord[],
        liveCards,
        _mode,
      ),
    [cards, hiddenCardIds, optimisticCards, liveCards, _mode],
  )

  const visibleTotal = Math.max(
    0,
    total + optimisticCards.length - hiddenCardIds.size,
  )
  const totalPages = Math.max(1, Math.ceil(visibleTotal / pageSize))

  // Close modal if selected card disappears from visible set
  useEffect(() => {
    if (
      selectedCard &&
      !visibleCards.some((card) => card.id === selectedCard.id)
    ) {
      selectCard(null)
    }
  }, [selectedCard, visibleCards, selectCard])

  // Remove optimistic cards that have arrived from the server
  useEffect(() => {
    for (const card of cards) {
      useUIStore.getState().removeOptimisticCard(card.id)
    }
  }, [cards])

  // === Real-time enrichment via Zustand store (driven by Supabase polling) ===
  const handleRealtimeCardUpdate = useCallback(
    (updatedCard: FeedCardRecord) => {
      upsertLiveCard(updatedCard as StoreFeedCardRecord)
    },
    [upsertLiveCard],
  )

  useRealtimeCardUpdates(handleRealtimeCardUpdate)

  // === RxJS Event Stream: subscribe to app-wide card events ===
  useEffect(() => {
    const sub = anyCardMutation$.subscribe((event) => {
      switch (event.type) {
        case 'saved': {
          const detail = event.payload
          if (!detail.id) return
          const optimisticCard: StoreFeedCardRecord = {
            id: detail.id,
            userId: detail.userId ?? null,
            type: detail.type,
            title: detail.title ?? null,
            content: detail.content ?? null,
            url: detail.url ?? null,
            imageUrl: detail.imageUrl ?? null,
            metadata: (detail.metadata ?? {}) as Record<string, unknown>,
            tags: detail.tags ?? [],
            createdAt: detail.createdAt ?? new Date().toISOString(),
            updatedAt: detail.updatedAt ?? null,
            archivedAt: detail.archivedAt ?? null,
            deletedAt: detail.deletedAt ?? null,
          }
          addOptimisticCard(optimisticCard)
          break
        }
        case 'changed': {
          clearOptimisticCards()
          break
        }
        default:
          break
      }
    })

    return () => sub.unsubscribe()
  }, [addOptimisticCard, clearOptimisticCards])

  // === DOM Event bridge — backward compat for components that dispatch via window ===
  useEffect(() => {
    const handleCardSaved = (event: Event) => {
      const detail = (event as CustomEvent<Partial<FeedCardRecord>>).detail
      if (!detail?.id) return

      const card: StoreFeedCardRecord = {
        id: detail.id,
        userId: detail.userId ?? null,
        type: detail.type ?? 'website',
        title: detail.title ?? null,
        content: detail.content ?? null,
        url: detail.url ?? null,
        imageUrl: detail.imageUrl ?? null,
        metadata: (detail.metadata ?? {}) as Record<string, unknown>,
        tags: detail.tags ?? [],
        createdAt: detail.createdAt ?? new Date().toISOString(),
        updatedAt: detail.updatedAt ?? detail.createdAt ?? new Date().toISOString(),
        archivedAt: detail.archivedAt ?? null,
        deletedAt: detail.deletedAt ?? null,
      }

      addOptimisticCard(card)
      // Also emit to RxJS bus so other subscribers get the event
      emit('card:saved', detail as Parameters<typeof emit<'card:saved'>>[1])
    }

    const handleCardsChanged = () => {
      clearOptimisticCards()
      emit('cards:changed', { refresh: true })
    }

    window.addEventListener('card-saved', handleCardSaved)
    window.addEventListener('cards-changed', handleCardsChanged)

    return () => {
      window.removeEventListener('card-saved', handleCardSaved)
      window.removeEventListener('cards-changed', handleCardsChanged)
    }
  }, [addOptimisticCard, clearOptimisticCards])

  // === Archive handler with optimistic removal via Zustand ===
  const handleArchive = useCallback(
    (id: string) => {
      const prevId = useUIStore.getState().selectedCardId
      hideCards([id])

      if (prevId === id) {
        selectCard(null)
      }

      void archiveCardMutation({ variables: { id } }).catch((error) => {
        console.error('[CardsCell] Archive failed:', error)
        unhideCard(id)
        if (prevId === id) {
          // Re-select the card if we have it in our cards list
          const card = cards.find((c) => c.id === id)
          if (card) selectCard(toFeedCard(card as unknown as FeedCardRecord))
        }
      })
    },
    [archiveCardMutation, cards, hideCards, selectCard, unhideCard],
  )

  return (
    <div className="px-4 py-6" style={{ maxWidth: 1200, margin: '0 auto' }}>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-xs" style={{ color: 'var(--foreground-muted)' }}>
          {visibleTotal} cards
        </p>
        {mode === 'DEFAULT' && (
          <a
            href="/archive"
            className="text-xs text-[var(--foreground-muted)] hover:text-amber-600 transition-colors flex items-center gap-1"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            Archived
          </a>
        )}
        {mode === 'ARCHIVE' && (
          <a
            href="/"
            className="text-xs text-[var(--foreground-muted)] hover:text-[var(--accent-primary)] transition-colors"
          >
            Back to Everything
          </a>
        )}
        {mode === 'TRASH' && (
          <a
            href="/"
            className="text-xs text-[var(--foreground-muted)] hover:text-[var(--accent-primary)] transition-colors"
          >
            Back to Everything
          </a>
        )}
      </div>

      {visibleCards.length === 0 ? (
        <Empty mode={mode} />
      ) : (
        <div className="masonry-grid">
          {visibleCards.map((card) => {
            const feedCard = card as unknown as FeedCardRecord

            return (
              <div key={card.id} className="masonry-item">
                <div
                  className="card-base cursor-pointer"
                  role="button"
                  tabIndex={0}
                  onClick={() => selectCard(toFeedCard(feedCard))}
                  onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      selectCard(toFeedCard(feedCard))
                    }
                  }}
                >
                  <FeedCardVisual card={feedCard} />
                  <FeedCardBody card={feedCard} showSummary />
                </div>
              </div>
            )
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-8 flex flex-col items-center gap-3 pb-4">
          <p className="text-xs" style={{ color: 'var(--foreground-muted)' }}>
            Page {page} of {totalPages} — showing {visibleCards.length} of{' '}
            {visibleTotal}
          </p>
          <div className="flex items-center gap-2">
            {page > 1 && onPrevPage && (
              <button
                onClick={onPrevPage}
                className="tactile-btn rounded-lg px-4 py-2 text-sm font-medium transition-colors"
                style={{
                  backgroundColor: 'var(--surface-card)',
                  color: 'var(--foreground)',
                  border: '1px solid var(--border-default)',
                }}
              >
                Previous
              </button>
            )}
            {hasMore && onNextPage && (
              <button
                onClick={onNextPage}
                className="tactile-btn rounded-lg px-4 py-2 text-sm font-medium transition-colors"
                style={{
                  backgroundColor: 'var(--foreground)',
                  color: 'var(--background)',
                }}
              >
                Next page
              </button>
            )}
          </div>
        </div>
      )}

      <CardDetailModal
        card={selectedCard}
        isOpen={selectedCard !== null}
        onClose={() => selectCard(null)}
        onArchive={handleArchive}
      />
    </div>
  )
}
