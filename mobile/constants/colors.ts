/**
 * BYOA colour tokens — single source of truth for the mobile app.
 *
 * Values are kept in sync with the web theme definition at
 * web/src/lib/themes/definitions/byoa.json so that both surfaces share
 * the same visual identity.  Update both files when changing a token.
 */

export const Colors = {
  // Surfaces
  background: '#FFFFFF',
  backgroundSecondary: '#F5F5F5',
  backgroundElevated: '#FFFFFF',

  // Foreground
  foreground: '#111111',
  foregroundMuted: '#666666',
  foregroundSubtle: '#999999',

  // Accent
  accentPrimary: '#0055FF',
  accentHover: '#0044CC',
  accentLight: 'rgba(0, 85, 255, 0.08)',

  // Borders
  border: 'rgba(0, 0, 0, 0.12)',
  borderHover: 'rgba(0, 0, 0, 0.24)',

  // Tag palette (matches web theme)
  tagGreen: '#007A3D',
  tagRed: '#CC0000',
  tagBlue: '#0055FF',
  tagOrange: '#CC6600',
  tagPurple: '#6633CC',
  tagPink: '#CC0066',
  tagCyan: '#007799',
  tagAmber: '#CC8800',

  // Semantic
  success: '#007A3D',
  warning: '#CC8800',
  error: '#CC0000',

  // Dark mode overrides
  dark: {
    background: '#0A0A0A',
    backgroundSecondary: '#161616',
    backgroundElevated: '#1E1E1E',
    foreground: '#F5F5F5',
    foregroundMuted: '#888888',
    foregroundSubtle: '#555555',
    border: 'rgba(255, 255, 255, 0.1)',
    borderHover: 'rgba(255, 255, 255, 0.2)',
  },
} as const

export type ColorKey = keyof typeof Colors
