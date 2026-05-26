import { useEffect } from 'react'
import { X, CheckCircle, AlertCircle, AlertTriangle, Info } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { ToastEntry } from '@/lib/stores/graphStore'

const ICON_MAP = {
  success: CheckCircle,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
}

const COLOR_MAP: Record<string, string> = {
  success: 'var(--accent-primary)',
  error: '#ef4444',
  warning: '#f59e0b',
  info: 'var(--accent-primary)',
}

interface ToastProps {
  toast: ToastEntry
  onDismiss: (id: string) => void
}

export default function Toast({ toast, onDismiss }: ToastProps) {
  const Icon = ICON_MAP[toast.variant]

  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), 4000)
    return () => clearTimeout(timer)
  }, [toast.id, onDismiss])

  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-lg px-4 py-3 shadow-lg text-sm',
        'animate-in slide-in-from-right',
      )}
      style={{
        backgroundColor: 'var(--surface-card)',
        border: '1px solid var(--border-default)',
        minWidth: 280,
        maxWidth: 400,
      }}
    >
      <Icon size={18} style={{ color: COLOR_MAP[toast.variant], flexShrink: 0, marginTop: 1 }} />
      <span className="flex-1" style={{ color: 'var(--foreground)' }}>{toast.message}</span>
      <button
        onClick={() => onDismiss(toast.id)}
        className="flex-shrink-0 rounded-full p-0.5 transition-colors hover:opacity-70"
        style={{ color: 'var(--foreground-muted)' }}
        aria-label="Dismiss"
      >
        <X size={14} />
      </button>
    </div>
  )
}
