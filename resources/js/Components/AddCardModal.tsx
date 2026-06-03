import { useState, useCallback } from 'react'
import { Dialog, DialogPanel, Transition, TransitionChild } from '@headlessui/react'
import { X, Link, Loader2, AlertCircle } from 'lucide-react'
import { useAppStore } from '@/lib/stores/appStore'
import { useGraphStore } from '@/lib/stores/graphStore'
import axios from 'axios'

export default function AddCardModal() {
  const addModalOpen = useAppStore((s) => s.addModalOpen)
  const setAddModalOpen = useAppStore((s) => s.setAddModalOpen)
  const addToast = useGraphStore((s) => s.addToast)

  const [url, setUrl] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleClose = useCallback(() => {
    if (saving) return
    setAddModalOpen(false)
    setUrl('')
    setError(null)
  }, [saving, setAddModalOpen])

  const isValidUrl = (str: string) => {
    try {
      new URL(str)
      return true
    } catch {
      return false
    }
  }

  const handleSave = useCallback(async () => {
    const trimmed = url.trim()
    if (!trimmed) {
      setError('Paste a URL to save.')
      return
    }
    if (!isValidUrl(trimmed)) {
      setError('That doesn\'t look like a valid URL.')
      return
    }

    setSaving(true)
    setError(null)

    try {
      const res = await axios.post('/api/cards', { url: trimmed }, {
        headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      })

      const card = res.data.data ?? res.data

      window.dispatchEvent(new CustomEvent('card-saved', { detail: card }))
      addToast({ id: crypto.randomUUID(), message: 'Saved to your mind', variant: 'success' })

      setAddModalOpen(false)
      setUrl('')
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : (typeof err === 'object' && err !== null && 'message' in err)
            ? String((err as { message: unknown }).message)
            : 'Failed to save. Try again.'
      setError(msg)
    } finally {
      setSaving(false)
    }
  }, [url, setAddModalOpen])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !saving) {
        e.preventDefault()
        handleSave()
      }
    },
    [handleSave, saving],
  )

  return (
    <Transition show={addModalOpen} leave="duration-200">
      <Dialog as="div" className="fixed inset-0 z-50 flex items-start justify-center pt-[20vh] p-4" onClose={handleClose}>
        <TransitionChild
          enter="ease-out duration-300" enterFrom="opacity-0" enterTo="opacity-100"
          leave="ease-in duration-200" leaveFrom="opacity-100" leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/50" />
        </TransitionChild>

        <TransitionChild
          enter="ease-out duration-300" enterFrom="opacity-0 scale-95" enterTo="opacity-100 scale-100"
          leave="ease-in duration-200" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95"
        >
          <DialogPanel
            className="relative mx-auto max-w-lg w-full rounded-xl overflow-hidden shadow-2xl"
            style={{ backgroundColor: 'var(--surface-card)' }}
          >
            <button
              onClick={handleClose}
              disabled={saving}
              className="absolute top-3 right-3 z-10 rounded-full p-1.5 transition-colors"
              style={{ backgroundColor: 'rgba(0,0,0,0.4)', color: 'white' }}
              aria-label="Close"
            >
              <X size={18} />
            </button>

            <div className="p-6 space-y-5">
              <div className="text-center">
                <h2 className="text-lg font-semibold" style={{ color: 'var(--foreground)' }}>
                  Save to mymind
                </h2>
                <p className="text-sm mt-1" style={{ color: 'var(--foreground-muted)' }}>
                  Paste a link — we'll handle the rest.
                </p>
              </div>

              <div className="relative">
                <div
                  className="flex items-center gap-3 px-4 py-3 rounded-lg border transition-colors"
                  style={{
                    borderColor: error ? '#ef4444' : 'var(--border-default)',
                    backgroundColor: 'var(--surface-default)',
                  }}
                >
                  <Link size={16} style={{ color: 'var(--foreground-muted)' }} />
                  <input
                    type="url"
                    value={url}
                    onChange={(e) => {
                      setUrl(e.target.value)
                      if (error) setError(null)
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder="https://..."
                    disabled={saving}
                    autoFocus
                    className="flex-1 bg-transparent border-none outline-none text-sm"
                    style={{ color: 'var(--foreground)' }}
                  />
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 text-sm" style={{ color: '#ef4444' }}>
                  <AlertCircle size={14} />
                  <span>{error}</span>
                </div>
              )}

              <button
                onClick={handleSave}
                disabled={saving || !url.trim()}
                className="w-full py-2.5 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-2"
                style={{
                  backgroundColor: saving || !url.trim() ? 'var(--surface-hover)' : 'var(--accent-primary)',
                  color: saving || !url.trim() ? 'var(--foreground-muted)' : 'white',
                  cursor: saving || !url.trim() ? 'not-allowed' : 'pointer',
                }}
              >
                {saving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Saving...
                  </>
                ) : (
                  'Save'
                )}
              </button>
            </div>
          </DialogPanel>
        </TransitionChild>
      </Dialog>
    </Transition>
  )
}
