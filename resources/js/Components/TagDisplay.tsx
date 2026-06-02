import { cn } from '@/lib/cn'

/**
 * Pastel color palette for AI-generated tags.
 */
export const TAG_COLORS = [
  { bg: '#E8F5E9', text: '#2E7D32', dot: '#10B981' }, // green
  { bg: '#FFF3E0', text: '#E65100', dot: '#F97316' }, // orange
  { bg: '#E3F2FD', text: '#1565C0', dot: '#3B82F6' }, // blue
  { bg: '#FCE4EC', text: '#C62828', dot: '#EC4899' }, // red/pink
  { bg: '#F3E5F5', text: '#7B1FA2', dot: '#8B5CF6' }, // purple
  { bg: '#E0F7FA', text: '#00838F', dot: '#14B8A6' }, // cyan
  { bg: '#FFF8E1', text: '#F57F17', dot: '#EAB308' }, // amber
  { bg: '#EFEBE9', text: '#4E342E', dot: '#EF4444' }, // warm brown
]

/**
 * Deterministic hash-based color assignment for tags.
 */
export function getTagColor(tag: string) {
  let hash = 0
  for (let i = 0; i < tag.length; i++) {
    hash = tag.charCodeAt(i) + ((hash << 5) - hash)
  }
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length]
}

interface TagDisplayProps {
  tags: string[]
  max?: number
  size?: 'sm' | 'md'
  className?: string
}

export function TagDisplay({ tags, max = 5, size = 'sm', className }: TagDisplayProps) {
  if (!tags || !tags.length) return null

  const visible = tags.slice(0, max)
  const overflow = tags.length - max

  return (
    <div className={cn('flex flex-wrap gap-1', className)}>
      {visible.map((tag) => {
        const color = getTagColor(tag)
        return (
          <span
            key={tag}
            className={cn(
              'rounded-full font-medium flex items-center gap-1',
              size === 'sm' ? 'text-[11px] px-2 py-0.5' : 'text-xs px-2.5 py-1',
            )}
            style={{
              backgroundColor: color.bg,
              color: color.text,
            }}
          >
             <span
              className="w-1.5 h-1.5 rounded-full flex-shrink-0"
              style={{ backgroundColor: color.dot }}
            />
            {tag}
          </span>
        )
      })}
      {overflow > 0 && (
        <span
          className={cn(
            'rounded-full font-medium',
            size === 'sm' ? 'text-[11px] px-2 py-0.5' : 'text-xs px-2.5 py-1',
          )}
          style={{ backgroundColor: 'var(--surface-hover)', color: 'var(--foreground-muted)' }}
        >
          +{overflow}
        </span>
      )}
    </div>
  )
}

export function TagShimmerPlaceholder({ className = '' }: { className?: string }) {
  return (
    <div className={cn('flex flex-wrap gap-1', className)}>
      {[56, 72, 48].map((width, i) => (
        <span
          key={i}
          className="flex items-center gap-1 animate-pulse"
        >
          <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-gray-200" />
          <span
            className="h-3 rounded bg-gray-100"
            style={{ width: `${width}px` }}
          />
        </span>
      ))}
    </div>
  );
}

export default TagDisplay;
