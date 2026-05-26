import { useState } from 'react'
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout'
import { Head, Link } from '@inertiajs/react'
import { ArrowLeft, Sparkles } from 'lucide-react'
import Card from '@/Components/Card'
import CardDetailModal from '@/Components/CardDetailModal'
import type { Card as CardType } from '@/lib/types'

interface Props {
  cards: CardType[]
  source: CardType | null
}

export default function FeedSimilar({ cards, source }: Props) {
  const [selectedCard, setSelectedCard] = useState<CardType | null>(null)

  return (
    <AuthenticatedLayout>
      <Head title="Similar Cards" />
      <div className="px-4 sm:px-6 pt-4 pb-24 sm:pb-4" style={{ maxWidth: 1200, margin: '0 auto' }}>
        <Link
          href={route('feed')}
          className="inline-flex items-center gap-1.5 text-xs font-medium mb-4 transition-colors"
          style={{ color: 'var(--foreground-muted)' }}
        >
          <ArrowLeft size={14} /> Back to Feed
        </Link>

        <div
          className="mb-6 rounded-xl p-4 flex items-start gap-3"
          style={{ backgroundColor: 'var(--surface-accent)' }}
        >
          <Sparkles size={20} style={{ color: 'var(--accent-primary)', flexShrink: 0, marginTop: 2 }} />
          <div>
            <h1 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
              Similar Minds
            </h1>
            <p className="text-xs mt-0.5" style={{ color: 'var(--foreground-muted)' }}>
              {source ? `Cards semantically related to "${source.title || 'untitled'}"` : 'Semantically related cards'}
              &nbsp;&middot;&nbsp;{cards.length} {cards.length === 1 ? 'result' : 'results'}
            </p>
          </div>
        </div>

        {cards.length === 0 ? (
          <div className="text-center py-20" style={{ color: 'var(--foreground-muted)' }}>
            <p className="text-sm">No similar cards found. Try enriching more cards first.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {cards.map((card) => (
              <Card key={card.id} card={card} onSelect={setSelectedCard} />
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
