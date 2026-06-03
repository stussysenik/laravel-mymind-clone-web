import { useEffect, useState, useCallback } from 'react'
import { X, ChevronLeft, ChevronRight } from 'lucide-react'

interface ImageLightboxProps {
  images: string[]
  initialIndex?: number
  /** Called when the lightbox closes; receives the last-viewed index so the
   *  caller can keep an inline carousel in sync (design D1). */
  onClose: (lastIndex: number) => void
}

export default function ImageLightbox({ images, initialIndex = 0, onClose }: ImageLightboxProps) {
  const count = images.length
  const clampedInitial = count > 0 ? Math.min(Math.max(initialIndex, 0), count - 1) : 0
  const [index, setIndex] = useState(clampedInitial)

  // Re-seed when the modal opens the lightbox at a different slide.
  useEffect(() => {
    setIndex(clampedInitial)
  }, [clampedInitial])

  const next = useCallback(() => {
    if (count > 1) setIndex((i) => (i + 1) % count)
  }, [count])

  const prev = useCallback(() => {
    if (count > 1) setIndex((i) => (i - 1 + count) % count)
  }, [count])

  const handleKey = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        // Read the latest index via functional update so close reports it.
        setIndex((i) => {
          onClose(i)
          return i
        })
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        next()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        prev()
      }
    },
    [onClose, next, prev],
  )

  useEffect(() => {
    document.addEventListener('keydown', handleKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = ''
    }
  }, [handleKey])

  const current = images[index]
  if (!current) return null

  const close = () => onClose(index)

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center"
      style={{ backgroundColor: 'rgba(0,0,0,0.92)' }}
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-label="Image viewer"
    >
      <button
        onClick={(e) => { e.stopPropagation(); close() }}
        className="absolute top-4 right-4 z-10 rounded-full p-1.5 transition-colors hover:bg-white/10"
        aria-label="Close lightbox"
      >
        <X size={24} color="white" />
      </button>

      {count > 1 && (
        <button
          onClick={(e) => { e.stopPropagation(); prev() }}
          className="absolute left-4 z-10 rounded-full p-2 transition-colors hover:bg-white/10"
          aria-label="Previous image"
        >
          <ChevronLeft size={32} color="white" />
        </button>
      )}
      {count > 1 && (
        <button
          onClick={(e) => { e.stopPropagation(); next() }}
          className="absolute right-4 z-10 rounded-full p-2 transition-colors hover:bg-white/10"
          aria-label="Next image"
        >
          <ChevronRight size={32} color="white" />
        </button>
      )}

      <img
        key={current}
        src={current}
        alt=""
        className="max-h-[90vh] max-w-[90vw] object-contain rounded-lg"
        onClick={(e) => e.stopPropagation()}
      />

      {count > 1 && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 text-xs font-medium text-white/80 bg-black/40 px-2.5 py-1 rounded-full backdrop-blur-sm">
          {index + 1} / {count}
        </div>
      )}
    </div>
  )
}
