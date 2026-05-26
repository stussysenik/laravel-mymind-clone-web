import { useRef, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'

interface TagScrollerProps {
  tags: string[]
  selectedTag?: string | null
  onTagSelect?: (tag: string) => void
  className?: string
}

export default function TagScroller({ tags, selectedTag, onTagSelect, className }: TagScrollerProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const checkScroll = () => {
    const el = scrollRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 4)
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 4)
  }

  useEffect(() => {
    checkScroll()
    const el = scrollRef.current
    if (!el) return
    el.addEventListener('scroll', checkScroll)
    return () => el.removeEventListener('scroll', checkScroll)
  }, [tags])

  const scroll = (dir: 'left' | 'right') => {
    const el = scrollRef.current
    if (!el) return
    el.scrollBy({ left: dir === 'left' ? -200 : 200, behavior: 'smooth' })
  }

  if (!tags.length) return null

  return (
    <div className={cn('relative flex items-center', className)}>
      {canScrollLeft && (
        <button
          onClick={() => scroll('left')}
          className="absolute left-0 z-10 flex items-center justify-center rounded-full"
          style={{
            width: 24, height: 24,
            backgroundColor: 'var(--surface-card)',
            border: '1px solid var(--border-default)',
            color: 'var(--foreground-muted)',
          }}
          aria-label="Scroll left"
        >
          <ChevronLeft size={14} />
        </button>
      )}
      <div
        ref={scrollRef}
        className="flex gap-1.5 overflow-x-auto scrollbar-hide py-1"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {tags.map((tag) => (
          <button
            key={tag}
            onClick={() => onTagSelect?.(tag)}
            className={cn(
              'whitespace-nowrap rounded-full text-xs font-medium px-3 py-1 transition-colors',
              selectedTag === tag && 'ring-2',
            )}
            style={{
              backgroundColor: selectedTag === tag ? 'var(--accent-primary)' : 'var(--surface-accent)',
              color: selectedTag === tag ? 'white' : 'var(--accent-primary)',
              ringColor: selectedTag === tag ? 'var(--accent-primary)' : undefined,
            }}
          >
            {tag}
          </button>
        ))}
      </div>
      {canScrollRight && (
        <button
          onClick={() => scroll('right')}
          className="absolute right-0 z-10 flex items-center justify-center rounded-full"
          style={{
            width: 24, height: 24,
            backgroundColor: 'var(--surface-card)',
            border: '1px solid var(--border-default)',
            color: 'var(--foreground-muted)',
          }}
          aria-label="Scroll right"
        >
          <ChevronRight size={14} />
        </button>
      )}
    </div>
  )
}
