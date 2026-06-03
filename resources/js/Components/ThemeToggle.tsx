import { useEffect } from 'react'
import { useAppStore } from '@/lib/stores/appStore'
import type { ThemeName } from '@/lib/stores/appStore'
import { cn } from '@/lib/cn'

interface ThemeToggleProps {
  className?: string
}

const THEMES: { name: ThemeName; label: string }[] = [
  { name: 'default', label: 'Default' },
  { name: 'nord', label: 'Nord' },
  { name: 'muji', label: 'Muji' },
  { name: 'brutalist', label: 'Brutalist' },
  { name: 'glassmorphism', label: 'Glass' },
  { name: 'nasa', label: 'NASA' },
  { name: 'neubrutalism', label: 'NeoBrut' },
  { name: 'retro-terminal', label: 'Retro' },
  { name: 'byoa', label: 'BYOA' },
]

function applyTheme(name: ThemeName) {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = name
  }
}

export default function ThemeToggle({ className }: ThemeToggleProps) {
  const activeTheme = useAppStore((s) => s.activeTheme)
  const setActiveTheme = useAppStore((s) => s.setActiveTheme)

  useEffect(() => {
    applyTheme(activeTheme)
  }, [activeTheme])

  return (
    <div className={cn('flex gap-1', className)}>
      {THEMES.map(({ name, label }) => (
        <button
          key={name}
          onClick={() => setActiveTheme(name)}
          className={cn(
            'rounded-full px-3 py-1 text-xs font-medium transition-colors',
            activeTheme === name && 'ring-2',
          )}
          style={{
            backgroundColor: activeTheme === name ? 'var(--accent-primary)' : 'var(--surface-hover)',
            color: activeTheme === name ? 'white' : 'var(--foreground-muted)',
          }}
          aria-label={`Switch to ${label} theme`}
          aria-pressed={activeTheme === name}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
