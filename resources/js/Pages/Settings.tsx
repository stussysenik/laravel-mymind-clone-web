import { useState } from 'react'
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout'
import { Head, router } from '@inertiajs/react'
import ThemeToggle from '@/Components/ThemeToggle'
import { apiPost, apiPatch } from '@/lib/apiClient'
import { useGraphStore } from '@/lib/stores/graphStore'
import { useAppStore } from '@/lib/stores/appStore'
import {
  FEED_LAYOUT_MODE_LIST,
  resolveFeedLayoutMode,
  type FeedLayoutMode,
} from '@/lib/feedLayout'

interface Preferences {
  graph_renderer: string | null
  graph_dimension: string | null
  feed_layout_mode: string | null
}

interface Props {
  preferences: Preferences | null
}

export default function Settings({ preferences }: Props) {
  const addToast = useGraphStore((s) => s.addToast)
  const activeTheme = useAppStore((s) => s.activeTheme)
  const [exporting, setExporting] = useState(false)
  const [layoutMode, setLayoutMode] = useState<FeedLayoutMode>(
    resolveFeedLayoutMode(preferences?.feed_layout_mode).mode,
  )
  const [savingLayout, setSavingLayout] = useState(false)

  const handleLayoutMode = async (mode: FeedLayoutMode) => {
    if (mode === layoutMode || savingLayout) return
    const previous = layoutMode
    setLayoutMode(mode)
    setSavingLayout(true)
    try {
      await apiPatch('/api/user/preferences', { feedLayoutMode: mode })
      // Refresh the shared feedLayoutMode prop so the feed reflects the
      // choice on the next visit without a full reload.
      router.reload({ only: ['feedLayoutMode'] })
      addToast({ id: crypto.randomUUID(), message: 'Feed layout updated', variant: 'success' })
    } catch {
      setLayoutMode(previous)
      addToast({ id: crypto.randomUUID(), message: 'Could not save layout', variant: 'error' })
    } finally {
      setSavingLayout(false)
    }
  }

  const handleExport = async () => {
    setExporting(true)
    try {
      const res = await apiPost('/api/cards/export', {}, {
        responseType: 'blob',
        headers: { Accept: 'text/csv' },
      })
      const url = URL.createObjectURL(res.data as Blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `mymind-export-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
      addToast({ id: crypto.randomUUID(), message: 'Export ready', variant: 'success' })
    } catch {
      addToast({ id: crypto.randomUUID(), message: 'Export failed', variant: 'error' })
    } finally {
      setExporting(false)
    }
  }

  return (
    <AuthenticatedLayout>
      <Head title="Settings" />
      <div className="px-4 sm:px-6 pt-4 pb-24 sm:pb-4" style={{ maxWidth: 800, margin: '0 auto' }}>
        <h1 className="text-lg font-semibold mb-6" style={{ color: 'var(--foreground)' }}>Settings</h1>

        <div className="space-y-8">
          {/* Theme */}
          <section>
            <h2 className="text-sm font-medium mb-3" style={{ color: 'var(--foreground)' }}>Theme</h2>
            <ThemeToggle />
          </section>

          {/* Feed Layout */}
          <section>
            <h2 className="text-sm font-medium mb-3" style={{ color: 'var(--foreground)' }}>Feed Layout</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {FEED_LAYOUT_MODE_LIST.map((m) => {
                const active = m.mode === layoutMode
                return (
                  <button
                    key={m.mode}
                    onClick={() => handleLayoutMode(m.mode)}
                    disabled={savingLayout}
                    aria-pressed={active}
                    className="text-left rounded-lg p-4 transition-colors disabled:opacity-60"
                    style={{
                      backgroundColor: active ? 'var(--surface-accent)' : 'var(--surface-hover)',
                      border: `1px solid ${active ? 'var(--accent-primary)' : 'var(--border-default)'}`,
                    }}
                  >
                    <span className="block text-sm font-medium" style={{ color: 'var(--foreground)' }}>{m.label}</span>
                    <span className="block text-xs mt-1" style={{ color: 'var(--foreground-muted)' }}>{m.description}</span>
                  </button>
                )
              })}
            </div>
          </section>

          {/* Graph Preferences */}
          <section>
            <h2 className="text-sm font-medium mb-3" style={{ color: 'var(--foreground)' }}>Graph</h2>
            <div className="rounded-lg p-4 space-y-2" style={{ backgroundColor: 'var(--surface-hover)' }}>
              <div className="flex items-center justify-between">
                <span className="text-xs" style={{ color: 'var(--foreground-muted)' }}>Renderer</span>
                <span className="text-xs font-medium" style={{ color: 'var(--foreground)' }}>{preferences?.graph_renderer ?? 'three'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs" style={{ color: 'var(--foreground-muted)' }}>Dimension</span>
                <span className="text-xs font-medium" style={{ color: 'var(--foreground)' }}>{preferences?.graph_dimension ?? '2d'}</span>
              </div>
            </div>
          </section>

          {/* API Tokens */}
          <section>
            <h2 className="text-sm font-medium mb-3" style={{ color: 'var(--foreground)' }}>API Tokens</h2>
            <div className="rounded-lg p-4" style={{ backgroundColor: 'var(--surface-hover)' }}>
              <p className="text-xs" style={{ color: 'var(--foreground-muted)' }}>
                API token management coming soon. Use the app API endpoints with your session cookie for now.
              </p>
            </div>
          </section>

          {/* Export */}
          <section>
            <h2 className="text-sm font-medium mb-3" style={{ color: 'var(--foreground)' }}>Export Data</h2>
            <button
              onClick={handleExport}
              disabled={exporting}
              className="rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50"
              style={{
                backgroundColor: 'var(--surface-hover)',
                color: 'var(--foreground)',
                border: '1px solid var(--border-default)',
              }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-accent)'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-hover)'}
            >
              {exporting ? 'Exporting...' : 'Export as CSV'}
            </button>
          </section>
        </div>
      </div>
    </AuthenticatedLayout>
  )
}
