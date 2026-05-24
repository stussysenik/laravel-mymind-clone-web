import { useState, useEffect, createContext, useContext, useCallback } from 'react'
import { X, Check, AlertCircle, AlertTriangle } from 'lucide-react'

import { cn } from 'src/lib/cn'

type ToastType = 'success' | 'error' | 'info' | 'warning'

interface Toast {
  id: string
  message: string
  type: ToastType
  onConfirm?: () => void
  confirmLabel?: string
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void
  showConfirm: (message: string, onConfirm: () => void, confirmLabel?: string) => void
}

const ToastContext = createContext<ToastContextType | null>(null)

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast must be used within ToastProvider')
  }
  return context
}

const typeStyles: Record<ToastType, { bg: string; icon: string; Icon: typeof Check }> = {
  success: { bg: 'bg-green-50 border-green-200', icon: 'text-green-600', Icon: Check },
  error: { bg: 'bg-red-50 border-red-200', icon: 'text-red-600', Icon: AlertCircle },
  warning: { bg: 'bg-amber-50 border-amber-200', icon: 'text-amber-600', Icon: AlertTriangle },
  info: { bg: 'bg-blue-50 border-blue-200', icon: 'text-blue-600', Icon: AlertCircle },
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = Math.random().toString(36).slice(2)
    setToasts(prev => [...prev, { id, message, type }])
  }, [])

  const showConfirm = useCallback((message: string, onConfirm: () => void, confirmLabel?: string) => {
    const id = Math.random().toString(36).slice(2)
    setToasts(prev => [...prev, { id, message, type: 'warning', onConfirm, confirmLabel }])
  }, [])

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])

  return (
    <ToastContext.Provider value={{ showToast, showConfirm }}>
      {children}
      <div className="fixed bottom-20 right-6 z-[100] flex flex-col gap-2">
        {toasts.map(toast => (
          <ToastItem
            key={toast.id}
            toast={toast}
            onRemove={() => removeToast(toast.id)}
          />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

function ToastItem({ toast, onRemove }: { toast: Toast; onRemove: () => void }) {
  const isConfirm = !!toast.onConfirm
  const style = typeStyles[toast.type]
  const Icon = style.Icon

  useEffect(() => {
    if (isConfirm) return
    const timer = setTimeout(onRemove, 3000)
    return () => clearTimeout(timer)
  }, [onRemove, isConfirm])

  return (
    <div className={cn('flex items-center gap-3 px-4 py-3 rounded-lg border shadow-lg animate-slide-up', style.bg)}>
      <Icon className={cn('h-5 w-5 shrink-0', style.icon)} />
      <span className="text-sm text-gray-800">{toast.message}</span>
      {isConfirm ? (
        <div className="flex items-center gap-2 ml-2">
          <button
            onClick={() => { toast.onConfirm?.(); onRemove() }}
            className="px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-600 text-white hover:bg-amber-700 transition-colors"
          >
            {toast.confirmLabel || 'Confirm'}
          </button>
          <button
            onClick={onRemove}
            className="px-3 py-1.5 text-xs font-medium rounded-md bg-white text-gray-600 border border-gray-200 hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          onClick={onRemove}
          className="ml-2 text-gray-400 hover:text-gray-600 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}

export default ToastProvider
