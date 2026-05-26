import { LayoutGrid, List, Network } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { GraphViewMode } from '@/lib/stores/graphStore'

interface ViewModeToggleProps {
  mode: GraphViewMode
  onChange: (mode: GraphViewMode) => void
  className?: string
}

const MODES: { value: GraphViewMode; label: string; icon: typeof LayoutGrid }[] = [
  { value: 'graph', label: 'Graph', icon: Network },
  { value: 'list', label: 'List', icon: List },
]

export default function ViewModeToggle({ mode, onChange, className }: ViewModeToggleProps) {
  return (
    <div
      className={cn('inline-flex items-center rounded-full', className)}
      style={{
        border: '1px solid var(--border-default)',
        backgroundColor: 'var(--surface-hover)',
        padding: '2px',
      }}
    >
      {MODES.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          onClick={() => onChange(value)}
          className={cn(
            'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
          )}
          style={{
            backgroundColor: mode === value ? 'var(--accent-primary)' : 'transparent',
            color: mode === value ? 'white' : 'var(--foreground-muted)',
          }}
          aria-label={label}
          aria-pressed={mode === value}
        >
          <Icon size={14} />
          <span className="hidden sm:inline">{label}</span>
        </button>
      ))}
    </div>
  )
}
