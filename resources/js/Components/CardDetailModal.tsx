import { useState, useCallback, useRef, useEffect } from 'react'
import { Dialog, DialogPanel, Transition, TransitionChild } from '@headlessui/react'
import { X, ExternalLink, Clock, Trash2, Archive, ImageOff, RotateCcw, Loader2, Pencil, Check, Plus, Maximize2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { Card } from '@/lib/types'
import { getTagColor } from '@/Components/TagDisplay'
import axios from 'axios'

interface CardDetailModalProps {
  card: Card | null
  loading?: boolean
  isOpen?: boolean
  onClose: () => void
  onDelete?: (id: string) => void
  onArchive?: (id: string) => void
  onRestore?: (id: string) => void
}

const TYPE_EMOJI: Record<string, string> = {
  article: '📄', image: '🖼', note: '📝', product: '🛍',
  book: '📚', video: '🎬', audio: '🎧', social: '💬',
  movie: '🎥', website: '🌐', twitter: '🐦', instagram: '📷',
  link: '🔗',
}

export default function CardDetailModal({ card, loading, isOpen, onClose, onDelete, onArchive, onRestore }: CardDetailModalProps) {
  const [imgError, setImgError] = useState(false)
  const [imageExpanded, setImageExpanded] = useState(false)
  const [editorState, setEditorState] = useState<{
    editingTitle: boolean
    editingNote: boolean
    titleValue: string
    noteValue: string
    tagsValue: string[]
    tagInput: string
    saving: boolean
  }>({
    editingTitle: false,
    editingNote: false,
    titleValue: '',
    noteValue: '',
    tagsValue: [],
    tagInput: '',
    saving: false,
  })

  const titleRef = useRef<HTMLInputElement>(null)
  const noteRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (card) {
      setEditorState(s => ({
        ...s,
        editingTitle: false,
        editingNote: false,
        titleValue: card.title ?? '',
        noteValue: card.metadata?.note ?? '',
        tagsValue: card.tags ?? [],
        tagInput: '',
      }))
      setImgError(false)
      setImageExpanded(false)
    }
  }, [card?.id])

  useEffect(() => {
    if (editorState.editingTitle && titleRef.current) {
      titleRef.current.focus()
      titleRef.current.select()
    }
  }, [editorState.editingTitle])

  useEffect(() => {
    if (editorState.editingNote && noteRef.current) {
      noteRef.current.focus()
    }
  }, [editorState.editingNote])

  const updateCard = useCallback(async (data: Record<string, unknown>) => {
    if (!card) return
    setEditorState(s => ({ ...s, saving: true }))
    try {
      await axios.put(`/api/cards/${card.id}`, data, {
        headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      })
      window.dispatchEvent(new CustomEvent('card-saved', { detail: { ...card, ...data } }))
    } catch (err) {
      console.error('[CardDetail] Update failed:', err)
    } finally {
      setEditorState(s => ({ ...s, saving: false }))
    }
  }, [card])

  const saveTitle = useCallback(() => {
    const trimmed = editorState.titleValue.trim()
    if (!trimmed || trimmed === (card?.title ?? '')) {
      setEditorState(s => ({ ...s, editingTitle: false }))
      return
    }
    updateCard({ title: trimmed })
    setEditorState(s => ({ ...s, editingTitle: false }))
  }, [editorState.titleValue, card?.title, updateCard])

  const saveNote = useCallback(() => {
    const trimmed = editorState.noteValue.trim()
    updateCard({ content: card?.content ?? '', metadata: { ...card?.metadata, note: trimmed } })
    setEditorState(s => ({ ...s, editingNote: false }))
  }, [editorState.noteValue, card?.content, card?.metadata, updateCard])

  const addTag = useCallback(() => {
    const tag = editorState.tagInput.trim().toLowerCase()
    if (!tag || editorState.tagsValue.includes(tag)) {
      setEditorState(s => ({ ...s, tagInput: '' }))
      return
    }
    const newTags = [...editorState.tagsValue, tag]
    setEditorState(s => ({ ...s, tagsValue: newTags, tagInput: '' }))
    updateCard({ tags: newTags })
  }, [editorState.tagInput, editorState.tagsValue, updateCard])

  const removeTag = useCallback((tag: string) => {
    const newTags = editorState.tagsValue.filter(t => t !== tag)
    setEditorState(s => ({ ...s, tagsValue: newTags }))
    updateCard({ tags: newTags })
  }, [editorState.tagsValue, updateCard])

  const images = (card?.metadata?.images as string[]) ?? (card?.imageUrl ? [card.imageUrl] : [])

  if (!card && !loading) return null

  const isTrashed = card?.deletedAt != null
  const isArchived = card?.archivedAt != null

  return (
    <Transition show={!!(card && isOpen)} leave="duration-200">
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
            className={cn(
              "relative mx-auto rounded-xl overflow-hidden shadow-2xl transition-all duration-300",
              imageExpanded ? "max-w-4xl w-full" : "max-w-2xl w-full"
            )}
            style={{ backgroundColor: 'var(--surface-card)' }}
          >
            <button
              onClick={onClose}
              className="absolute top-3 right-3 z-20 rounded-full p-1.5 transition-colors"
              style={{ backgroundColor: 'rgba(0,0,0,0.4)', color: 'white' }}
              aria-label="Close"
            >
              <X size={18} />
            </button>

            {card?.imageUrl && !imgError && (
              <div className="relative group">
                <div
                  className={cn(
                    "w-full overflow-hidden",
                    imageExpanded ? "max-h-[70vh]" : "max-h-80"
                  )}
                >
                  <img
                    src={card.imageUrl}
                    alt=""
                    className={cn(
                      "w-full object-cover cursor-pointer transition-all",
                      imageExpanded ? "h-auto" : "h-full"
                    )}
                    onError={() => setImgError(true)}
                    onClick={() => setImageExpanded(!imageExpanded)}
                  />
                </div>
                <button
                  onClick={() => setImageExpanded(!imageExpanded)}
                  className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                  aria-label={imageExpanded ? "Collapse image" : "Expand image"}
                >
                  <Maximize2 size={14} />
                </button>
              </div>
            )}

            {card?.imageUrl && imgError && (
              <div className="flex items-center justify-center h-48" style={{ backgroundColor: 'var(--surface-hover)' }}>
                <ImageOff size={32} style={{ color: 'var(--foreground-muted)' }} />
              </div>
            )}

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'var(--accent-primary)' }} />
                </div>
              ) : card ? (
                <>
                  <div className="flex items-start gap-3">
                    <span className="text-2xl" aria-hidden>{TYPE_EMOJI[card.type] || '📄'}</span>
                    <div className="flex-1 min-w-0">
                      {editorState.editingTitle ? (
                        <div className="flex items-center gap-2">
                          <input
                            ref={titleRef}
                            value={editorState.titleValue}
                            onChange={e => setEditorState(s => ({ ...s, titleValue: e.target.value }))}
                            onBlur={saveTitle}
                            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); saveTitle() } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setEditorState(s => ({ ...s, editingTitle: false })) } }}
                            className="flex-1 text-lg font-semibold bg-transparent border-b-2 outline-none px-1 py-0.5"
                            style={{ borderColor: 'var(--accent-primary)', color: 'var(--foreground)' }}
                            disabled={editorState.saving}
                          />
                          {editorState.saving && <Loader2 size={16} className="animate-spin" style={{ color: 'var(--accent-primary)' }} />}
                        </div>
                      ) : (
                        <div className="flex items-start gap-2 group/title">
                          <h2 className="text-lg font-semibold leading-snug flex-1" style={{ color: 'var(--foreground)' }}>
                            {card.title || 'Untitled'}
                          </h2>
                          <button
                            onClick={() => setEditorState(s => ({ ...s, editingTitle: true, titleValue: card.title ?? '' }))}
                            className="p-1 rounded opacity-0 group-hover/title:opacity-100 transition-opacity hover:bg-[var(--surface-hover)]"
                            aria-label="Edit title"
                          >
                            <Pencil size={14} style={{ color: 'var(--foreground-muted)' }} />
                          </button>
                        </div>
                      )}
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

                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium" style={{ color: 'var(--foreground-muted)' }}>Tags</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {editorState.tagsValue.map(tag => {
                        const color = getTagColor(tag)
                        return (
                          <span
                            key={tag}
                            className="rounded-full font-medium flex items-center gap-1 text-[11px] px-2 py-0.5 group/tag"
                            style={{ backgroundColor: color.bg, color: color.text }}
                          >
                            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: color.dot }} />
                            {tag}
                            <button
                              onClick={() => removeTag(tag)}
                              className="ml-0.5 opacity-0 group-hover/tag:opacity-100 transition-opacity hover:text-red-500"
                              aria-label={`Remove tag ${tag}`}
                            >
                              <X size={10} />
                            </button>
                          </span>
                        )
                      })}
                      <div className="flex items-center gap-1">
                        <input
                          value={editorState.tagInput}
                          onChange={e => setEditorState(s => ({ ...s, tagInput: e.target.value }))}
                          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag() } if (e.key === 'Escape' && editorState.tagInput) { e.preventDefault(); e.stopPropagation(); setEditorState(s => ({ ...s, tagInput: '' })) } }}
                          placeholder="Add tag..."
                          className="text-[11px] bg-transparent border border-dashed rounded-full px-2 py-0.5 w-[80px] outline-none"
                          style={{ borderColor: 'var(--border-default)', color: 'var(--foreground-muted)' }}
                        />
                        <button
                          onClick={addTag}
                          disabled={!editorState.tagInput.trim()}
                          className="p-0.5 rounded-full hover:bg-[var(--surface-hover)] disabled:opacity-30"
                          aria-label="Add tag"
                        >
                          <Plus size={12} style={{ color: 'var(--foreground-muted)' }} />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 group/note">
                      <span className="text-xs font-medium" style={{ color: 'var(--foreground-muted)' }}>Notes</span>
                      <button
                        onClick={() => setEditorState(s => ({ ...s, editingNote: !s.editingNote, noteValue: card.metadata?.note ?? '' }))}
                        className="p-0.5 rounded opacity-0 group-hover/note:opacity-100 transition-opacity hover:bg-[var(--surface-hover)]"
                        aria-label="Edit note"
                      >
                        <Pencil size={11} style={{ color: 'var(--foreground-muted)' }} />
                      </button>
                    </div>
                    {editorState.editingNote ? (
                      <div className="space-y-2">
                        <textarea
                          ref={noteRef}
                          value={editorState.noteValue}
                          onChange={e => setEditorState(s => ({ ...s, noteValue: e.target.value }))}
                          onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setEditorState(s => ({ ...s, editingNote: false })) } }}
                          rows={3}
                          className="w-full text-sm bg-transparent border rounded-lg px-3 py-2 outline-none resize-none"
                          style={{ borderColor: 'var(--accent-primary)', color: 'var(--foreground)' }}
                          placeholder="Add a note..."
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={saveNote}
                            disabled={editorState.saving}
                            className="text-xs px-3 py-1 rounded-lg font-medium text-white flex items-center gap-1"
                            style={{ backgroundColor: 'var(--accent-primary)' }}
                          >
                            {editorState.saving ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                            Save
                          </button>
                          <button
                            onClick={() => setEditorState(s => ({ ...s, editingNote: false }))}
                            className="text-xs px-3 py-1 rounded-lg font-medium"
                            style={{ color: 'var(--foreground-muted)' }}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--foreground-muted)' }}>
                        {card.metadata?.note || 'No notes yet.'}
                      </p>
                    )}
                  </div>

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
