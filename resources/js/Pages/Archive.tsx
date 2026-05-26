import { useState, useCallback } from 'react'
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout'
import { Head } from '@inertiajs/react'
import Card from '@/Components/Card'
import CardDetailModal from '@/Components/CardDetailModal'
import { apiPost } from '@/lib/apiClient'
import { useGraphStore } from '@/lib/stores/graphStore'
import type { Card as CardType } from '@/lib/types'

interface Props {
  cards: { data: CardType[] }
}

export default function Archive({ cards }: Props) {
  const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set())
  const [selectedCard, setSelectedCard] = useState<CardType | null>(null)
  const [isBulkUnarchiving, setIsBulkUnarchiving] = useState(false)
  const addToast = useGraphStore((s) => s.addToast)

  const handleUnarchive = useCallback(async (id: string) => {
    setDeletedIds((prev) => new Set(prev).add(id))
    try {
      await apiPost(`/api/cards/${id}/unarchive`)
      addToast({ id: crypto.randomUUID(), message: 'Card unarchived', variant: 'success' })
    } catch {
      setDeletedIds((prev) => { const next = new Set(prev); next.delete(id); return next })
      addToast({ id: crypto.randomUUID(), message: 'Failed to unarchive card', variant: 'error' })
    }
  }, [addToast])

  const handleUnarchiveAll = useCallback(async () => {
    const ids = cards.data.filter((c) => !deletedIds.has(c.id)).map((c) => c.id)
    if (ids.length === 0 || !confirm(`Unarchive all ${ids.length} items?`)) return
    setIsBulkUnarchiving(true)
    try {
      await Promise.all(ids.map((id) => apiPost(`/api/cards/${id}/unarchive`)))
      ids.forEach((id) => setDeletedIds((prev) => new Set(prev).add(id)))
      addToast({ id: crypto.randomUUID(), message: `Unarchived ${ids.length} cards`, variant: 'success' })
    } catch {
      addToast({ id: crypto.randomUUID(), message: 'Failed to unarchive all', variant: 'error' })
    } finally {
      setIsBulkUnarchiving(false)
    }
  }, [cards.data, deletedIds, addToast])

  const visibleCards = cards.data.filter((c) => !deletedIds.has(c.id))

  return (
    <AuthenticatedLayout>
      <Head title="Archive" />
      <div className="px-4 sm:px-6 pt-4 pb-24 sm:pb-4" style={{ maxWidth: 1200, margin: '0 auto' }}>
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-lg font-semibold" style={{ color: 'var(--foreground)' }}>Archive</h1>
          {visibleCards.length > 0 && (
            <button
              onClick={handleUnarchiveAll}
              disabled={isBulkUnarchiving}
              className="text-xs px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
              style={{ color: 'var(--foreground-muted)' }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-hover)'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
            >
              {isBulkUnarchiving ? 'Unarchiving...' : 'Unarchive All'}
            </button>
          )}
        </div>

        {visibleCards.length === 0 ? (
          <div className="text-center py-20" style={{ color: 'var(--foreground-muted)' }}>
            No archived cards.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleCards.map((card) => (
              <div key={card.id} className="relative group">
                <button
                  onClick={() => handleUnarchive(card.id)}
                  className="absolute top-2 left-2 z-10 hidden group-hover:flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium shadow-sm transition-colors"
                  style={{
                    backgroundColor: 'var(--surface-card)',
                    border: '1px solid var(--border-default)',
                    color: 'var(--foreground-muted)',
                  }}
                  aria-label="Unarchive card"
                >
                  Unarchive
                </button>
                <Card card={card} onSelect={setSelectedCard} />
              </div>
            ))}
          </div>
        )}

        <CardDetailModal
          card={selectedCard}
          onClose={() => setSelectedCard(null)}
        />
      </div>
    </AuthenticatedLayout>
  )
}
