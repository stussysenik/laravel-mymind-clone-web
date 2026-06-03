import { useState, useMemo } from 'react'
import { ExternalLink, ImageOff, Globe, FileText, StickyNote, ShoppingBag, BookOpen, Play, Volume2, Users, Film } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { Card as CardType } from '@/lib/types'
import TagDisplay, { TagShimmerPlaceholder } from '@/Components/TagDisplay'
import { cva, type VariantProps } from 'class-variance-authority'
import { detectPlatform } from '@/lib/platforms'
import { CardActions } from './cards/CardActions'
import { CardProcessingBadge, isCardProcessing } from './cards/CardProcessingBadge'

import TwitterCard from './cards/TwitterCard'
import InstagramCard from './cards/InstagramCard'
import YouTubeCard from './cards/YouTubeCard'

const cardVariants = cva(
  'group relative flex flex-col overflow-hidden transition-all duration-300 ease-out cursor-pointer br3 ba',
  {
    variants: {
      type: {
        article: 'bg-white border-black/5 hover:border-black/10 shadow-sm hover:shadow-md',
        image: 'bg-white border-black/5 hover:border-black/10 shadow-sm hover:shadow-md',
        note: 'border-orange-200 shadow-sm hover:shadow-md',
        product: 'bg-white border-black/5 hover:border-black/10 shadow-sm hover:shadow-md',
        book: 'bg-white border-black/5 hover:border-black/10 shadow-sm hover:shadow-md',
        video: 'bg-white border-black/5 hover:border-black/10 shadow-sm hover:shadow-md',
        audio: 'bg-white border-black/5 hover:border-black/10 shadow-sm hover:shadow-md',
        social: 'bg-white border-black/5 hover:border-black/10 shadow-sm hover:shadow-md',
        movie: 'bg-white border-black/5 hover:border-black/10 shadow-sm hover:shadow-md',
        website: 'bg-white border-black/5 hover:border-black/10 shadow-sm hover:shadow-md',
        twitter: 'bg-white border-black/5 hover:border-black/10 shadow-sm hover:shadow-md',
        instagram: 'bg-white border-black/5 hover:border-black/10 shadow-sm hover:shadow-md',
      },
      selected: {
        true: 'ring-2 ring-orange-500 ring-offset-2 z-10 scale-[1.02] shadow-xl',
        false: '',
      }
    },
    defaultVariants: {
      type: 'website',
      selected: false,
    }
  }
)

interface CardProps extends VariantProps<typeof cardVariants> {
  card: CardType
  onSelect?: (card: CardType) => void
  onArchive?: (id: string) => void
  onDelete?: (id: string) => void
  className?: string
  isSelected?: boolean
}

const TYPE_ICONS: Record<string, any> = {
  article: FileText, image: Globe, note: StickyNote, product: ShoppingBag,
  book: BookOpen, video: Play, audio: Volume2, social: Users,
  movie: Film, website: Globe,
}

const TYPE_EMOJI: Record<string, string> = {
  article: '📄', image: '🖼', note: '📝', product: '🛍',
  book: '📚', video: '🎬', audio: '🎧', social: '💬',
  movie: '🎥', website: '🌐',
}

export default function Card(props: CardProps) {
  const { card, onSelect, onArchive, onDelete } = props
  const platform = detectPlatform(card.url)

  if (platform === 'twitter') {
    return (
      <TwitterCard
        card={card}
        onClick={() => onSelect?.(card)}
        onArchive={onArchive ? () => onArchive(card.id) : undefined}
        onDelete={onDelete ? () => onDelete(card.id) : undefined}
      />
    )
  }
  if (platform === 'instagram') {
    return (
      <InstagramCard
        card={card}
        onClick={() => onSelect?.(card)}
        onArchive={onArchive ? () => onArchive(card.id) : undefined}
        onDelete={onDelete ? () => onDelete(card.id) : undefined}
      />
    )
  }
  if (platform === 'youtube') {
    return (
      <YouTubeCard
        card={card}
        onClick={() => onSelect?.(card)}
        onArchive={onArchive ? () => onArchive(card.id) : undefined}
        onDelete={onDelete ? () => onDelete(card.id) : undefined}
      />
    )
  }

  return <GenericCard {...props} />
}

function GenericCard({ card, onSelect, onArchive, onDelete, className, isSelected = false }: CardProps) {
  const [imgError, setImgError] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const Icon = TYPE_ICONS[card.type] || Globe

  const isNote = card.type === 'note'

  const visual = useMemo(() => {
    if (isNote) {
      return (
        <div 
          className="pa4 bg-gradient-to-br from-amber-50 to-orange-50 min-h-[140px] flex flex-col justify-center items-center text-center"
          style={{ background: 'linear-gradient(135deg, #FFF3E0 0%, #FFE0B2 50%, #FFCC80 100%)' }}
        >
          <h4 className="text-[10px] fw6 text-orange-600 mb2 flex items-center gap-1.5 uppercase tracking-wider">
            <span className="w-1.5 h-1.5 br-100 bg-orange-500" />
            Highlight
          </h4>
          <p className="text-sm text-amber-900 font-serif leading-relaxed line-clamp-6 italic">
            "{card.content || card.title || 'Start typing...'}"
          </p>
        </div>
      )
    }

    if (card.imageUrl && !imgError) {
      return (
        <div className="relative w-full aspect-[4/3] overflow-hidden bg-gray-100 dark:bg-gray-800">
          <img
            src={card.imageUrl}
            alt=""
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
            onError={() => setImgError(true)}
          />
        </div>
      )
    }

    return (
      <div
        className="flex items-center justify-center w-full aspect-[4/3]"
        style={{ backgroundColor: 'var(--surface-hover)' }}
      >
        {card.imageUrl && imgError ? (
           <ImageOff size={24} style={{ color: 'var(--foreground-muted)' }} />
        ) : (
           <Icon size={32} className="opacity-20" />
        )}
      </div>
    )
  }, [card, imgError, isNote])

  return (
    <div
      className={cn(
        cardVariants({ type: card.type as any, selected: false }),
        isHovered && 'ring-2 ring-orange-500 z-10 shadow-xl',
        className
      )}
      onClick={() => onSelect?.(card)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {visual}

      {!isNote && (
        <CardProcessingBadge
          cardId={card.id}
          metadata={card.metadata}
          createdAt={card.createdAt}
          accentColor="var(--accent-primary)"
          variant="light"
        />
      )}

      <CardActions
        isHovered={isHovered}
        onArchive={onArchive ? () => onArchive(card.id) : undefined}
        onDelete={onDelete ? () => onDelete(card.id) : undefined}
      />

      {!isNote && (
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

          {card.tags.length > 0 ? (
            <TagDisplay tags={card.tags} max={3} />
          ) : isCardProcessing(card.metadata) ? (
            <TagShimmerPlaceholder />
          ) : null}

          {card.url && (
            <div className="flex items-center justify-between mt-auto pt-1">
              <a
                href={card.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[10px] hover:underline"
                style={{ color: 'var(--accent-primary)' }}
                onClick={(e) => e.stopPropagation()}
              >
                <Globe size={10} />
                <span className="truncate max-w-[120px]">{new URL(card.url).hostname}</span>
              </a>
              <ExternalLink size={10} className="text-gray-300" />
            </div>
          )}
        </div>
      )}

      {isSelected && (
        <div className="absolute inset-0 pointer-events-none border-2 border-orange-500 br3 animate-pulse" />
      )}
    </div>
  )
}
