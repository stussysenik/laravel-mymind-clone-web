import { create } from 'zustand'

export type ThemeName = 'default' | 'brutalist' | 'byoa' | 'glassmorphism' | 'muji' | 'nasa' | 'neubrutalism' | 'nord' | 'retro-terminal'

interface AppState {
  activeTheme: ThemeName
  sidebarOpen: boolean
  addModalOpen: boolean
  addModalUrl: string
  searchQuery: string
  searchActive: boolean
  settingsModalOpen: boolean
  localAIEnabled: boolean

  setActiveTheme: (theme: ThemeName) => void
  setSidebarOpen: (open: boolean) => void
  setAddModalOpen: (open: boolean) => void
  setAddModalUrl: (url: string) => void
  setSearchQuery: (query: string) => void
  setSearchActive: (active: boolean) => void
  setSettingsModalOpen: (open: boolean) => void
  setLocalAIEnabled: (enabled: boolean) => void
}

function load<T>(key: string, fallback: T): T {
  try {
    const val = localStorage.getItem(key)
    return val ? (JSON.parse(val) as T) : fallback
  } catch {
    return fallback
  }
}

function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* noop */
  }
}

export const useAppStore = create<AppState>()((set) => ({
  activeTheme: load<ThemeName>('byoa_theme', 'default'),
  sidebarOpen: false,
  addModalOpen: false,
  addModalUrl: '',
  searchQuery: '',
  searchActive: false,
  settingsModalOpen: false,
  localAIEnabled: load<boolean>('byoa_local_ai', false),

  setActiveTheme: (theme) => {
    save('byoa_theme', theme)
    set({ activeTheme: theme })
  },
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setAddModalOpen: (open) => set({ addModalOpen: open }),
  setAddModalUrl: (url) => set({ addModalUrl: url }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setSearchActive: (active) => set({ searchActive: active }),
  setSettingsModalOpen: (open) => set({ settingsModalOpen: open }),
  setLocalAIEnabled: (enabled) => {
    save('byoa_local_ai', enabled)
    set({ localAIEnabled: enabled })
  },
}))

export const anyModalOpen = (): boolean => {
  const s = useAppStore.getState()
  return s.addModalOpen || s.settingsModalOpen
}
