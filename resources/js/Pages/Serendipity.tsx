import { useState, useEffect, useCallback } from 'react'
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout'
import { Head, router } from '@inertiajs/react'
import { ChevronLeft, ChevronRight, Shuffle, ArrowLeft, Globe, ExternalLink } from 'lucide-react'
import type { Card as CardType } from '@/lib/types'
import CardDetailModal from '@/Components/CardDetailModal'
import { apiGet } from '@/lib/apiClient'

interface Props {
  cards: CardType[]
}

const COUNT_OPTIONS = [5, 10, 20, 50]

export default function Serendipity({ cards: initialCards }: Props) {
  const [cards, setCards] = useState(initialCards)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [isShuffling, setIsShuffling] = useState(false)
  const [cardCount, setCardCount] = useState(20)

  const currentCard = cards[currentIndex]

  const nextCard = useCallback(() => {
    setCurrentIndex((prev) => Math.min(prev + 1, cards.length - 1))
  }, [cards.length])

  const prevCard = useCallback(() => {
    setCurrentIndex((prev) => Math.max(prev - 1, 0))
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      switch (e.key) {
        case 'ArrowRight': case 'j': e.preventDefault(); nextCard(); break
        case 'ArrowLeft': case 'k': e.preventDefault(); prevCard(); break
        case ' ': case 'Enter': e.preventDefault(); setIsDetailOpen(true); break
        case 'Escape': setIsDetailOpen(false); break
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [nextCard, prevCard])

  const handleShuffle = useCallback(async () => {
    setIsShuffling(true)
    try {
      const { data } = await apiGet<{ cards: CardType[] }>('/api/graph/serendipity')
      if (data.cards?.length) {
        setCards(data.cards)
        setCurrentIndex(0)
      }
    } catch (err) {
      console.error('[Serendipity] Shuffle failed:', err)
    } finally {
      setIsShuffling(false)
    }
  }, [])

  const deleteCard = useCallback((cardId: string) => {
    setCards((prev) => prev.filter((c) => c.id !== cardId))
    setCurrentIndex((prev) => Math.min(prev, cards.length - 2))
    setIsDetailOpen(false)
  }, [cards.length])

  const archiveCard = useCallback(async (cardId: string) => {
    setCards((prev) => prev.filter((c) => c.id !== cardId))
    setCurrentIndex((prev) => Math.min(prev, cards.length - 2))
    setIsDetailOpen(false)
  }, [cards.length])

  if (cards.length === 0) {
    return (
      <AuthenticatedLayout>
        <Head title="Serendipity" />
        <div className="flex flex-col items-center justify-center py-20 text-center px-4">
          <h3 className="text-xl font-medium mb-2" style={{ color: 'var(--foreground)' }}>Nothing to discover</h3>
          <p className="text-sm mb-6" style={{ color: 'var(--foreground-muted)' }}>Save some cards to start your serendipity journey.</p>
          <button
            onClick={() => router.get(route('feed'))}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium"
            style={{ backgroundColor: 'var(--accent-primary)', color: 'white' }}
          >
            <ArrowLeft size={16} /> Back to Feed
          </button>
        </div>
      </AuthenticatedLayout>
    )
  }

  return (
    <AuthenticatedLayout>
      <Head title="Serendipity" />
      <div className="min-h-[80vh] flex flex-col px-4 py-4">
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => router.get(route('feed'))}
            className="flex items-center gap-2 text-sm font-medium transition-colors"
            style={{ color: 'var(--foreground-muted)' }}
            onMouseEnter={(e) => e.currentTarget.style.color = 'var(--foreground)'}
            onMouseLeave={(e) => e.currentTarget.style.color = 'var(--foreground-muted)'}
          >
            <ArrowLeft size={16} /> Back
          </button>

          <div className="flex items-center gap-2">
            <select
              value={cardCount}
              onChange={(e) => setCardCount(Number(e.target.value))}
              disabled={isShuffling}
              className="rounded-full px-3 py-2 text-xs font-medium transition-colors"
              style={{
                backgroundColor: 'var(--surface-hover)',
                color: 'var(--foreground)',
                border: '1px solid var(--border-default)',
              }}
              aria-label="Number of cards"
            >
              {COUNT_OPTIONS.map((n) => (
                <option key={n} value={n}>{n} cards</option>
              ))}
            </select>

            <button
              onClick={handleShuffle}
              disabled={isShuffling}
              className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors"
              style={{
                backgroundColor: 'var(--surface-hover)',
                color: 'var(--foreground)',
                border: '1px solid var(--border-default)',
              }}
            >
              <Shuffle size={14} className={isShuffling ? 'animate-spin' : ''} />
              {isShuffling ? 'Shuffling...' : 'Shuffle'}
            </button>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center relative">
          <button
            onClick={prevCard}
            disabled={currentIndex === 0}
            className="absolute left-0 lg:left-4 z-10 rounded-full p-2 transition-all disabled:opacity-20"
            style={{ color: 'var(--foreground-muted)' }}
            aria-label="Previous card"
          >
            <ChevronLeft size={32} />
          </button>

          {currentCard && (
            <div
              className="relative max-w-2xl w-full cursor-pointer group"
              onClick={() => setIsDetailOpen(true)}
            >
              <div
                className="aspect-[4/3] w-full overflow-hidden rounded-xl relative"
                style={{ backgroundColor: 'var(--surface-hover)' }}
              >
                {currentCard.imageUrl ? (
                  <img
                    src={currentCard.imageUrl}
                    alt=""
                    className="absolute inset-0 w-full h-full object-contain"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Globe size={64} style={{ color: 'var(--foreground-muted)', opacity: 0.3 }} />
                  </div>
                )}
                {currentCard.url && (
                  <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
                    style={{ backgroundColor: 'rgba(0,0,0,0.6)', color: 'white' }}>
                    <Globe size={12} />
                    <span>{new URL(currentCard.url).hostname}</span>
                  </div>
                )}
              </div>

              <div className="mt-4 text-center px-4">
                <h2 className="text-xl md:text-2xl font-semibold leading-tight" style={{ color: 'var(--foreground)' }}>
                  {currentCard.title || 'Untitled'}
                </h2>
                {currentCard.content && (
                  <p className="mt-2 text-sm line-clamp-2" style={{ color: 'var(--foreground-muted)' }}>
                    {currentCard.content}
                  </p>
                )}
                {currentCard.tags.length > 0 && (
                  <div className="mt-3 flex justify-center gap-2 flex-wrap">
                    {currentCard.tags.slice(0, 5).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full px-2.5 py-1 text-xs font-medium"
                        style={{ backgroundColor: 'var(--surface-accent)', color: 'var(--accent-primary)' }}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                <div className="mt-4 text-xs opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: 'var(--foreground-muted)' }}>
                  Click or press Space to view details
                </div>
              </div>
            </div>
          )}

          <button
            onClick={nextCard}
            disabled={currentIndex >= cards.length - 1}
            className="absolute right-0 lg:right-4 z-10 rounded-full p-2 transition-all disabled:opacity-20"
            style={{ color: 'var(--foreground-muted)' }}
            aria-label="Next card"
          >
            <ChevronRight size={32} />
          </button>
        </div>

        <div className="py-6 flex flex-col items-center gap-3">
          <span className="text-xs" style={{ color: 'var(--foreground-muted)' }}>
            {currentIndex + 1} / {cards.length}
          </span>
          <div className="flex items-center gap-1.5">
            {cards.slice(0, 20).map((_, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentIndex(idx)}
                className="rounded-full transition-all duration-200"
                style={{
                  width: idx === currentIndex ? 16 : 6,
                  height: 6,
                  backgroundColor: idx === currentIndex ? 'var(--accent-primary)' : 'var(--border-default)',
                }}
                aria-label={`Go to card ${idx + 1}`}
              />
            ))}
            {cards.length > 20 && (
              <span className="text-xs ml-1" style={{ color: 'var(--foreground-muted)' }}>+{cards.length - 20} more</span>
            )}
          </div>

          <div className="hidden md:flex items-center gap-4 text-xs" style={{ color: 'var(--foreground-muted)' }}>
            <span><kbd className="px-1 py-0.5 rounded" style={{ backgroundColor: 'var(--surface-hover)' }}>←</kbd> <kbd className="px-1 py-0.5 rounded" style={{ backgroundColor: 'var(--surface-hover)' }}>→</kbd> Navigate</span>
            <span><kbd className="px-1 py-0.5 rounded" style={{ backgroundColor: 'var(--surface-hover)' }}>Space</kbd> View Details</span>
          </div>
        </div>

        <CardDetailModal
          card={isDetailOpen ? currentCard : null}
          onClose={() => setIsDetailOpen(false)}
          onDelete={deleteCard}
          onArchive={archiveCard}
        />
      </div>
    </AuthenticatedLayout>
  )
}
