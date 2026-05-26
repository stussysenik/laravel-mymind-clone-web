import { useState } from 'react'
import { ExternalLink, ImageOff } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { Card as CardType } from '@/lib/types'
import TagDisplay from '@/Components/TagDisplay'

interface CardProps {
  card: CardType
  onSelect?: (card: CardType) => void
  className?: string
}

const TYPE_EMOJI: Record<string, string> = {
  article: '📄', image: '🖼', note: '📝', product: '🛍',
  book: '📚', video: '🎬', audio: '🎧', social: '💬',
  movie: '🎥', website: '🌐',
}

export default function Card({ card, onSelect, className }: CardProps) {
  const [imgError, setImgError] = useState(false)

  return (
    <div
      className={cn('rounded-lg overflow-hidden transition-shadow hover:shadow-md cursor-pointer', className)}
      style={{
        backgroundColor: 'var(--card-bg)',
        border: '1px solid var(--border-default)',
      }}
      onClick={() => onSelect?.(card)}
    >
      {card.imageUrl && !imgError ? (
        <div className="relative w-full aspect-[4/3] overflow-hidden bg-gray-100 dark:bg-gray-800">
          <img
            src={card.imageUrl}
            alt=""
            className="w-full h-full object-cover transition-transform hover:scale-105"
            loading="lazy"
            onError={() => setImgError(true)}
          />
        </div>
      ) : card.imageUrl && imgError ? (
        <div
          className="flex items-center justify-center w-full aspect-[4/3]"
          style={{ backgroundColor: 'var(--surface-hover)' }}
        >
          <ImageOff size={24} style={{ color: 'var(--foreground-muted)' }} />
        </div>
      ) : null}

      <div className="p-3 space-y-1.5">
        <div className="flex items-start gap-2">
          <span className="text-base flex-shrink-0 mt-0.5" aria-hidden>{TYPE_EMOJI[card.type] || '📄'}</span>
          <h3 className="text-sm font-medium leading-snug line-clamp-2 flex-1" style={{ color: 'var(--foreground)' }}>
            {card.title || 'Untitled'}
          </h3>
        </div>

        {card.content && (
          <p className="text-xs line-clamp-2" style={{ color: 'var(--foreground-muted)' }}>
            {card.content}
          </p>
        )}

        {card.tags.length > 0 && (
          <TagDisplay tags={card.tags} max={3} />
        )}

        {card.url && (
          <a
            href={card.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs mt-1 hover:underline"
            style={{ color: 'var(--foreground-muted)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <ExternalLink size={10} />
            <span className="truncate max-w-[200px]">{new URL(card.url).hostname}</span>
          </a>
        )}
      </div>
    </div>
  )
}
