import { useState, useEffect } from 'react'

import { navigate, routes } from '@redwoodjs/router'
import { Metadata } from '@redwoodjs/web'
import { HexColorPicker } from 'react-colorful'
import { useAuth } from 'src/auth'
import { useLocalAI } from 'src/lib/local-ai'
import { Sun, Moon, Monitor, Brain, Download, LogOut } from 'lucide-react'

type Theme = 'light' | 'dark' | 'system'

function getStoredTheme(): Theme {
  if (typeof window === 'undefined') return 'system'
  return (localStorage.getItem('mymind-theme') as Theme) || 'system'
}

function applyTheme(theme: Theme) {
  const root = document.documentElement
  if (theme === 'system') {
    root.removeAttribute('data-theme')
    // Let prefers-color-scheme handle it
    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    root.classList.toggle('dark', isDark)
  } else {
    root.setAttribute('data-theme', theme)
    root.classList.toggle('dark', theme === 'dark')
  }
}

const SettingsPage = () => {
  const { currentUser, logOut } = useAuth()
  const localAI = useLocalAI()
  const [theme, setTheme] = useState<Theme>(getStoredTheme)

  useEffect(() => {
    applyTheme(theme)
    localStorage.setItem('mymind-theme', theme)
  }, [theme])

  // Listen for system theme changes when in system mode
  useEffect(() => {
    if (theme !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = () => applyTheme('system')
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [theme])

  const themeOptions: { value: Theme; icon: typeof Sun; label: string }[] = [
    { value: 'light', icon: Sun, label: 'Light' },
    { value: 'dark', icon: Moon, label: 'Dark' },
    { value: 'system', icon: Monitor, label: 'System' },
  ]

  return (
    <>
      <Metadata title="Settings" />
      <div className="px-4 sm:px-6 py-6 max-w-lg mx-auto">
        <h2 className="font-serif text-xl mb-6" style={{ color: 'var(--foreground)' }}>
          Settings
        </h2>

        {/* Account */}
        <section className="mb-8">
          <h3 className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--foreground-muted)' }}>
            Account
          </h3>
          <div
            className="p-4 rounded-xl"
            style={{ backgroundColor: 'var(--surface-card)', border: '1px solid var(--border-default)' }}
          >
            <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
              {currentUser?.email || 'Not logged in'}
            </p>
          </div>
        </section>

        {/* Appearance — theme toggle */}
        <section className="mb-8">
          <h3 className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--foreground-muted)' }}>
            Appearance
          </h3>
          <div
            className="p-4 rounded-xl"
            style={{ backgroundColor: 'var(--surface-card)', border: '1px solid var(--border-default)' }}
          >
            <p className="text-sm mb-3" style={{ color: 'var(--foreground)' }}>Theme</p>
            <div className="flex gap-2">
              {themeOptions.map(({ value, icon: Icon, label }) => (
                <button
                  key={value}
                  onClick={() => setTheme(value)}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-all"
                  style={{
                    backgroundColor: theme === value ? 'var(--accent-primary)' : 'var(--surface-soft)',
                    color: theme === value ? '#FFFFFF' : 'var(--foreground-muted)',
                    border: theme === value ? 'none' : '1px solid var(--border-subtle)',
                  }}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* AI Settings */}
        <section className="mb-8">
          <h3 className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--foreground-muted)' }}>
            AI
          </h3>
          <div
            className="p-4 rounded-xl"
            style={{ backgroundColor: 'var(--surface-card)', border: '1px solid var(--border-default)' }}
          >
            {/* Local AI toggle */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Brain className="h-4 w-4" style={{ color: 'var(--foreground-muted)' }} />
                <div>
                  <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                    Browser AI Classification
                  </p>
                  <p className="text-[11px]" style={{ color: 'var(--foreground-muted)' }}>
                    Gemma 3 running locally — ~700MB download
                  </p>
                </div>
              </div>
              <button
                onClick={() => localAI.setEnabled(!localAI.enabled)}
                className="relative w-11 h-6 rounded-full transition-colors"
                style={{
                  backgroundColor: localAI.enabled ? 'var(--accent-primary)' : 'var(--border-default)',
                }}
              >
                <span
                  className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform"
                  style={{ left: localAI.enabled ? 22 : 2 }}
                />
              </button>
            </div>

            {/* Status */}
            <div className="text-[11px] flex items-center gap-1.5" style={{ color: 'var(--foreground-muted)' }}>
              {localAI.status === 'ready' && (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Ready — classifies content instantly
                </>
              )}
              {localAI.status === 'loading' && (
                <>
                  <Download className="h-3 w-3 animate-pulse" />
                  Downloading model... {Math.round(localAI.downloadProgress * 100)}%
                </>
              )}
              {localAI.status === 'error' && (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                  Error loading model
                </>
              )}
              {localAI.status === 'idle' && !localAI.enabled && (
                <>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--border-emphasis)' }} />
                  {localAI.isReady ? 'Disabled' : 'Not initialized'}
                </>
              )}
            </div>
          </div>
        </section>

        {/* Data */}
        <section className="mb-8">
          <h3 className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--foreground-muted)' }}>
            Data
          </h3>
          <div
            className="p-4 rounded-xl"
            style={{ backgroundColor: 'var(--surface-card)', border: '1px solid var(--border-default)' }}
          >
            <button
              disabled
              className="w-full py-2.5 rounded-lg text-sm font-medium opacity-50 cursor-not-allowed"
              style={{
                backgroundColor: 'var(--surface-soft)',
                color: 'var(--foreground-muted)',
              }}
            >
              Export All Data (Coming Soon)
            </button>
          </div>
        </section>

        {/* Accent Color */}
        <section className="mb-8">
          <h3 className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--foreground-muted)' }}>
            Accent Color
          </h3>
          <div
            className="p-4 rounded-xl"
            style={{ backgroundColor: 'var(--surface-card)', border: '1px solid var(--border-default)' }}
            ref={pickerRef}
          >
            {/* Presets */}
            <div className="flex flex-wrap gap-2.5 mb-4">
              {ACCENT_PRESETS.map((p) => (
                <button
                  key={p.hex}
                  onClick={() => commitAccent(p.hex)}
                  className="h-8 w-8 rounded-full transition-transform active:scale-90"
                  style={{
                    backgroundColor: p.hex,
                    boxShadow: savedAccent.toUpperCase() === p.hex.toUpperCase()
                      ? `0 0 0 2px var(--background), 0 0 0 3.5px ${p.hex}`
                      : 'inset 0 0 0 1px rgba(0,0,0,0.1)',
                  }}
                  title={p.label}
                  aria-label={p.label}
                />
              ))}
            </div>

            {/* Saved custom colors */}
            {savedColors.length > 0 && (
              <div className="mb-4">
                <p className="text-[10px] uppercase tracking-widest mb-2" style={{ color: 'var(--foreground-muted)' }}>
                  Saved
                </p>
                <div className="flex flex-wrap gap-2">
                  {savedColors.map((hex) => (
                    <button
                      key={hex}
                      onClick={() => commitAccent(hex)}
                      onContextMenu={(e) => {
                        e.preventDefault()
                        removeCustomColor(hex)
                      }}
                      className="h-7 w-7 rounded-full transition-transform active:scale-90"
                      style={{
                        backgroundColor: hex,
                        boxShadow: savedAccent.toUpperCase() === hex.toUpperCase()
                          ? `0 0 0 2px var(--background), 0 0 0 3.5px ${hex}`
                          : 'inset 0 0 0 1px rgba(0,0,0,0.1)',
                      }}
                      title={`${hex} (long-press to remove)`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Hex input row */}
            <div className="flex items-center gap-2 mb-3">
              <button
                className="h-8 w-8 shrink-0 rounded-lg"
                style={{ backgroundColor: previewColor }}
                onClick={() => setShowPicker(!showPicker)}
                aria-label="Toggle color picker"
              />
              <div
                className="flex items-center flex-1 gap-1.5 rounded-lg px-3 py-2"
                style={{
                  backgroundColor: 'var(--surface-soft)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <span className="text-xs font-mono" style={{ color: 'var(--foreground-muted)' }}>#</span>
                <input
                  type="text"
                  value={hexInput.replace('#', '')}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6)
                    setHexInput('#' + val)
                    if (val.length === 6) previewAccent('#' + val)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitAccent(previewColor)
                  }}
                  className="flex-1 bg-transparent text-sm font-mono outline-none"
                  style={{ color: 'var(--foreground)' }}
                  maxLength={6}
                  placeholder="FF6B4A"
                />
              </div>
            </div>

            {/* Color picker */}
            {showPicker && (
              <>
                <div className="rounded-xl overflow-hidden mb-3" style={{ border: '1px solid var(--border-subtle)' }}>
                  <HexColorPicker
                    color={previewColor}
                    onChange={previewAccent}
                    style={{ width: '100%', height: 220 }}
                  />
                </div>

                {/* Action buttons */}
                <div className="flex gap-2">
                  <button
                    onClick={saveCustomColor}
                    className="flex-1 rounded-lg py-2.5 text-sm font-medium transition-all active:scale-[0.98]"
                    style={{
                      backgroundColor: previewColor,
                      color: '#fff',
                      textShadow: '0 1px 2px rgba(0,0,0,0.2)',
                    }}
                  >
                    Save Color
                  </button>
                  {isDirty && (
                    <button
                      onClick={() => previewAccent(savedAccent)}
                      className="rounded-lg px-4 py-2.5 text-sm font-medium"
                      style={{
                        backgroundColor: 'var(--surface-soft)',
                        color: 'var(--foreground-muted)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </>
            )}

            {/* Reset to default */}
            {savedAccent !== DEFAULT_ACCENT && !showPicker && (
              <button
                onClick={() => commitAccent(DEFAULT_ACCENT)}
                className="mt-2 w-full rounded-lg py-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--surface-soft)',
                  color: 'var(--foreground-muted)',
                }}
              >
                Reset to default
              </button>
            )}
          </div>
        </section>

        {/* AI Settings */}
        <section className="mb-8">
          <h3 className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--foreground-muted)' }}>
            AI
          </h3>
          <div
            className="p-4 rounded-xl"
            style={{ backgroundColor: 'var(--surface-card)', border: '1px solid var(--border-default)' }}
          >
            {/* Local AI toggle */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Brain className="h-4 w-4" style={{ color: 'var(--foreground-muted)' }} />
                <div>
                  <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                    Browser AI Classification
                  </p>
                  <p className="text-[11px]" style={{ color: 'var(--foreground-muted)' }}>
                    {LOCAL_AI_RUNTIME.modelLabel} running locally — {LOCAL_AI_RUNTIME.downloadLabel}
                  </p>
                </div>
              </div>
              <button
                onClick={() => localAI.setEnabled(!localAI.enabled)}
                className="relative w-11 h-6 rounded-full transition-colors"
                style={{
                  backgroundColor: localAI.enabled ? 'var(--accent-primary)' : 'var(--border-default)',
                }}
              >
                <span
                  className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform"
                  style={{ left: localAI.enabled ? 22 : 2 }}
                />
              </button>
            </div>

            {/* Status */}
            <div className="text-[11px] flex items-center gap-1.5" style={{ color: 'var(--foreground-muted)' }}>
              {localAI.status === 'ready' && (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Ready — classifies content instantly
                </>
              )}
              {localAI.status === 'loading' && (
                <>
                  <Download className="h-3 w-3 animate-pulse" />
                  Downloading model... {Math.round(localAI.downloadProgress)}%
                </>
              )}
              {localAI.status === 'error' && (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                  Error loading model
                </>
              )}
              {localAI.status === 'idle' && !localAI.enabled && (
                <>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--border-emphasis)' }} />
                  {localAI.isReady ? 'Disabled' : 'Not initialized'}
                </>
              )}
            </div>
          </div>
        </section>

        {/* Data */}
        <section className="mb-8">
          <h3 className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--foreground-muted)' }}>
            Data
          </h3>
          <div
            className="p-4 rounded-xl"
            style={{ backgroundColor: 'var(--surface-card)', border: '1px solid var(--border-default)' }}
          >
            <ExportBuilder />
          </div>
        </section>

        {/* Graph renderer — 2D backend picker (advanced) */}
        <section className="mb-8">
          <h3 className="text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--foreground-muted)' }}>
            Graph renderer
          </h3>
          <p className="text-xs mb-3" style={{ color: 'var(--foreground-muted)', opacity: 0.7 }}>
            Advanced: when 2D is active, pick which 2D backend renders your graph.
          </p>
          <div
            className="p-4 rounded-xl"
            style={{ backgroundColor: 'var(--surface-card)', border: '1px solid var(--border-default)' }}
          >
            <GraphRendererPicker />
          </div>
        </section>

        <MobileCaptureSection />

        {/* Sign out */}
        <button
          onClick={async () => {
            await logOut()
            navigate(routes.login())
          }}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-medium transition-colors"
          style={{
            backgroundColor: 'var(--surface-danger)',
            color: 'var(--foreground)',
            border: '1px solid var(--border-default)',
            minHeight: 'var(--touch-target-min)',
          }}
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </>
  )
}

export default SettingsPage
