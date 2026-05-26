import { cn } from '@/lib/cn'

interface GraphDimensionToggleProps {
  value: '2d' | '3d'
  onChange: (next: '2d' | '3d') => void
  disabled?: boolean
}

export function GraphDimensionToggle({ value, onChange, disabled = false }: GraphDimensionToggleProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Graph dimensionality"
      className={cn(
        'flex rounded-[10px] overflow-hidden transition-opacity duration-100',
        disabled && 'opacity-60'
      )}
      style={{
        backgroundColor: 'var(--surface-floating)',
        border: '1px solid var(--border-subtle)',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      {(['2d', '3d'] as const).map((dim) => {
        const isActive = value === dim
        return (
          <button
            key={dim}
            role="radio"
            aria-checked={isActive}
            disabled={disabled}
            onClick={() => onChange(dim)}
            className={cn(
              'inline-flex items-center justify-center transition-colors duration-150',
              'min-w-[44px] min-h-[44px] px-[14px] text-[13px] border-none',
              isActive
                ? 'font-semibold text-[var(--foreground)] bg-[var(--surface-soft)]'
                : 'font-normal text-[var(--foreground-muted)] bg-transparent',
              disabled ? 'cursor-default' : 'cursor-pointer'
            )}
            style={{ letterSpacing: '0.02em' }}
          >
            {dim === '2d' ? '2D' : '3D'}
          </button>
        )
      })}
    </div>
  )
}
