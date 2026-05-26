import { useState, useCallback } from 'react'
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout'
import { Head } from '@inertiajs/react'
import Card from '@/Components/Card'
import CardDetailModal from '@/Components/CardDetailModal'
import { apiPost, apiDelete } from '@/lib/apiClient'
import { useGraphStore } from '@/lib/stores/graphStore'
import type { Card as CardType } from '@/lib/types'

interface Props {
  cards: { data: CardType[] }
}

export default function Trash({ cards }: Props) {
  const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set())
  const [selectedCard, setSelectedCard] = useState<CardType | null>(null)
  const addToast = useGraphStore((s) => s.addToast)

  const handleRestore = useCallback(async (id: string) => {
    setDeletedIds((prev) => new Set(prev).add(id))
    try {
      await apiPost(`/api/cards/${id}/restore`)
      addToast({ id: crypto.randomUUID(), message: 'Card restored', variant: 'success' })
    } catch {
      setDeletedIds((prev) => { const next = new Set(prev); next.delete(id); return next })
      addToast({ id: crypto.randomUUID(), message: 'Failed to restore card', variant: 'error' })
    }
  }, [addToast])

  const handleForceDelete = useCallback(async (id: string) => {
    if (!confirm('Permanently delete this card? This cannot be undone.')) return
    setDeletedIds((prev) => new Set(prev).add(id))
    try {
      await apiDelete(`/api/cards/${id}/force`)
      addToast({ id: crypto.randomUUID(), message: 'Card permanently deleted', variant: 'info' })
    } catch {
      setDeletedIds((prev) => { const next = new Set(prev); next.delete(id); return next })
      addToast({ id: crypto.randomUUID(), message: 'Failed to delete card', variant: 'error' })
    }
  }, [addToast])

  const visibleCards = cards.data.filter((c) => !deletedIds.has(c.id))

  return (
    <AuthenticatedLayout>
      <Head title="Trash" />
      <div className="px-4 sm:px-6 pt-4 pb-24 sm:pb-4" style={{ maxWidth: 1200, margin: '0 auto' }}>
        <h1 className="text-lg font-semibold mb-4" style={{ color: 'var(--foreground)' }}>Trash</h1>

        {visibleCards.length === 0 ? (
          <div className="text-center py-20" style={{ color: 'var(--foreground-muted)' }}>
            Trash is empty.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleCards.map((card) => (
              <div key={card.id} className="relative group">
                <div className="absolute top-2 left-2 z-10 hidden group-hover:flex items-center gap-1">
                  <button
                    onClick={() => handleRestore(card.id)}
                    className="rounded-full px-2 py-1 text-xs font-medium shadow-sm transition-colors"
                    style={{
                      backgroundColor: 'var(--surface-card)',
                      border: '1px solid var(--border-default)',
                      color: 'var(--foreground-muted)',
                    }}
                    aria-label="Restore card"
                  >
                    Restore
                  </button>
                  <button
                    onClick={() => handleForceDelete(card.id)}
                    className="rounded-full px-2 py-1 text-xs font-medium shadow-sm transition-colors"
                    style={{
                      backgroundColor: 'var(--surface-card)',
                      border: '1px solid #ef4444',
                      color: '#ef4444',
                    }}
                    aria-label="Delete permanently"
                  >
                    Delete
                  </button>
                </div>
                <Card card={card} onSelect={setSelectedCard} />
              </div>
            ))}
          </div>
        )}

        <CardDetailModal
          card={selectedCard}
          onClose={() => setSelectedCard(null)}
          onDelete={handleForceDelete}
        />
      </div>
    </AuthenticatedLayout>
  )
}
