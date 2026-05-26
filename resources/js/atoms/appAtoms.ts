/**
 * @deprecated Migrated to useAppStore (Zustand). Import from 'src/lib/stores/appStore' instead.
 * These re-exports provide backward compatibility during migration.
 */

import { atom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'

export type ThemeName =
  | 'default'
  | 'brutalist'
  | 'glassmorphism'
  | 'muji'
  | 'nasa'
  | 'neubrutalism'
  | 'nord'
  | 'retro-terminal'

export const activeThemeAtom = atomWithStorage<ThemeName>('byoa_theme', 'default')
export const sidebarOpenAtom = atom<boolean>(false)
export const addModalOpenAtom = atom<boolean>(false)
export const addModalUrlAtom = atom<string>('')
export const searchQueryAtom = atom<string>('')
export const searchActiveAtom = atom<boolean>(false)
export const settingsModalOpenAtom = atom<boolean>(false)
export const localAIEnabledAtom = atomWithStorage<boolean>('byoa_local_ai', false)

export const anyModalOpenAtom = atom((get) =>
  get(addModalOpenAtom) || get(settingsModalOpenAtom)
)
