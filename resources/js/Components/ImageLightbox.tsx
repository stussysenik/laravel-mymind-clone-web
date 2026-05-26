import { useEffect, useCallback } from 'react'
import { X, ChevronLeft, ChevronRight } from 'lucide-react'

interface ImageLightboxProps {
  images: string[]
  initialIndex?: number
  onClose: () => void
}

export default function ImageLightbox({ images, initialIndex = 0, onClose }: ImageLightboxProps) {
  const current = images[initialIndex]

  const handleKey = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    },
    [onClose],
  )

  useEffect(() => {
    document.addEventListener('keydown', handleKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = ''
    }
  }, [handleKey])

  if (!current) return null

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center"
      style={{ backgroundColor: 'rgba(0,0,0,0.92)' }}
      onClick={onClose}
    >
      <button
        onClick={(e) => { e.stopPropagation(); onClose() }}
        className="absolute top-4 right-4 z-10 rounded-full p-1.5 transition-colors hover:bg-white/10"
        aria-label="Close lightbox"
      >
        <X size={24} color="white" />
      </button>

      {images.length > 1 && initialIndex > 0 && (
        <button
          onClick={(e) => e.stopPropagation()}
          className="absolute left-4 z-10 rounded-full p-2 transition-colors hover:bg-white/10"
          aria-label="Previous image"
        >
          <ChevronLeft size={32} color="white" />
        </button>
      )}
      {images.length > 1 && initialIndex < images.length - 1 && (
        <button
          onClick={(e) => e.stopPropagation()}
          className="absolute right-4 z-10 rounded-full p-2 transition-colors hover:bg-white/10"
          aria-label="Next image"
        >
          <ChevronRight size={32} color="white" />
        </button>
      )}

      <img
        src={current}
        alt=""
        className="max-h-[90vh] max-w-[90vw] object-contain rounded-lg"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  )
}
