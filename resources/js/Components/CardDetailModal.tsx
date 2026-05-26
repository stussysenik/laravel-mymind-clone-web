import { useState } from 'react'
import { Dialog, DialogPanel, Transition, TransitionChild } from '@headlessui/react'
import { X, ExternalLink, Clock, Tag, Trash2, Archive, ImageOff, RefreshCw, RotateCcw, Loader2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { Card } from '@/lib/types'
import TagDisplay from '@/Components/TagDisplay'

interface CardDetailModalProps {
  card: Card | null
  loading?: boolean
  onClose: () => void
  onDelete?: (id: string) => void
  onArchive?: (id: string) => void
  onRestore?: (id: string) => void
}

const TYPE_EMOJI: Record<string, string> = {
  article: '📄', image: '🖼', note: '📝', product: '🛍',
  book: '📚', video: '🎬', audio: '🎧', social: '💬',
  movie: '🎥', website: '🌐',
}

export default function CardDetailModal({ card, loading, onClose, onDelete, onArchive, onRestore }: CardDetailModalProps) {
  const [imgError, setImgError] = useState(false)

  const isTrashed = card?.deletedAt != null
  const isArchived = card?.archivedAt != null

  if (!card && !loading) return null

  return (
    <Transition show={!!card} leave="duration-200">
      <Dialog as="div" className="fixed inset-0 z-50 flex items-center justify-center p-4" onClose={onClose}>
        <TransitionChild
          enter="ease-out duration-300" enterFrom="opacity-0" enterTo="opacity-100"
          leave="ease-in duration-200" leaveFrom="opacity-100" leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/50" />
        </TransitionChild>

        <TransitionChild
          enter="ease-out duration-300" enterFrom="opacity-0 scale-95" enterTo="opacity-100 scale-100"
          leave="ease-in duration-200" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95"
        >
          <DialogPanel
            className="relative mx-auto max-w-2xl w-full rounded-xl overflow-hidden shadow-2xl"
            style={{ backgroundColor: 'var(--surface-card)' }}
          >
            <button
              onClick={onClose}
              className="absolute top-3 right-3 z-10 rounded-full p-1.5 transition-colors"
              style={{ backgroundColor: 'rgba(0,0,0,0.4)', color: 'white' }}
              aria-label="Close"
            >
              <X size={18} />
            </button>

            {card.imageUrl && !imgError ? (
              <div className="w-full max-h-80 overflow-hidden">
                <img
                  src={card.imageUrl}
                  alt=""
                  className="w-full h-full object-cover"
                  onError={() => setImgError(true)}
                />
              </div>
            ) : card.imageUrl && imgError ? (
              <div className="flex items-center justify-center h-48" style={{ backgroundColor: 'var(--surface-hover)' }}>
                <ImageOff size={32} style={{ color: 'var(--foreground-muted)' }} />
              </div>
            ) : null}

            <div className="p-6 space-y-4">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'var(--accent-primary)' }} />
                </div>
              ) : card ? (
                <>
                  <div className="flex items-start gap-3">
                    <span className="text-2xl" aria-hidden>{TYPE_EMOJI[card.type] || '📄'}</span>
                    <div className="flex-1 min-w-0">
                      <h2 className="text-lg font-semibold leading-snug" style={{ color: 'var(--foreground)' }}>
                        {card.title || 'Untitled'}
                      </h2>
                      <span
                        className="inline-block mt-1 text-xs font-medium px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: 'var(--surface-accent)', color: 'var(--accent-primary)' }}
                      >
                        {card.type}
                      </span>
                    </div>
                  </div>

                  {card.content && (
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--foreground-muted)' }}>
                      {card.content}
                    </p>
                  )}

                  {card.tags.length > 0 && (
                    <div className="flex items-start gap-2">
                      <Tag size={14} className="mt-0.5 flex-shrink-0" style={{ color: 'var(--foreground-muted)' }} />
                      <TagDisplay tags={card.tags} size="md" />
                    </div>
                  )}

                  <div className="flex items-center gap-4 text-xs" style={{ color: 'var(--foreground-muted)' }}>
                    <div className="flex items-center gap-1">
                      <Clock size={12} />
                      <span>{new Date(card.createdAt).toLocaleDateString()}</span>
                    </div>
                    {card.url && (
                      <a
                        href={card.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:underline"
                      >
                        <ExternalLink size={12} />
                        <span className="truncate max-w-[200px]">{new URL(card.url).hostname}</span>
                      </a>
                    )}
                  </div>

                  <div className="flex gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-default)' }}>
                    {onRestore && (isTrashed || isArchived) && (
                      <button
                        onClick={() => onRestore(card.id)}
                        className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg transition-colors"
                        style={{ color: 'var(--accent-primary)' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-hover)'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                      >
                        <RotateCcw size={14} /> Restore
                      </button>
                    )}
                    {onArchive && !isArchived && !isTrashed && (
                      <button
                        onClick={() => onArchive(card.id)}
                        className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg transition-colors"
                        style={{ color: 'var(--foreground-muted)' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-hover)'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                      >
                        <Archive size={14} /> Archive
                      </button>
                    )}
                    {onDelete && (
                      <button
                        onClick={() => onDelete(card.id)}
                        className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg transition-colors ml-auto"
                        style={{ color: '#ef4444' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-hover)'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          </DialogPanel>
        </TransitionChild>
      </Dialog>
    </Transition>
  )
}
