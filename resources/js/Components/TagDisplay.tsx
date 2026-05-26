import { cn } from '@/lib/cn'

interface TagDisplayProps {
  tags: string[]
  max?: number
  size?: 'sm' | 'md'
  className?: string
}

export default function TagDisplay({ tags, max = 5, size = 'sm', className }: TagDisplayProps) {
  if (!tags.length) return null

  const visible = tags.slice(0, max)
  const overflow = tags.length - max

  return (
    <div className={cn('flex flex-wrap gap-1', className)}>
      {visible.map((tag) => (
        <span
          key={tag}
          className={cn(
            'rounded-full font-medium',
            size === 'sm' ? 'text-[11px] px-2 py-0.5' : 'text-xs px-2.5 py-1',
          )}
          style={{
            backgroundColor: 'var(--surface-accent)',
            color: 'var(--accent-primary)',
          }}
        >
          {tag}
        </span>
      ))}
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
