import { defineConfig, presetUno, presetTypography } from 'unocss'
import { theme } from './src/theme'

export default defineConfig({
  presets: [
    presetUno(),
    presetTypography(),
  ],
  theme: {
    colors: theme.colors,
    fontFamily: theme.fontFamily,
    spacing: theme.spacing,
    animation: theme.animation,
    durations: theme.durations,
    radii: theme.radii,
  },
  rules: [
    // Add specific tachyons fallbacks if presetUno misses them
  ],
  shortcuts: [
    // Tachyons-like shortcuts
    ['pa3', 'pa-3'], // padding all 3
    ['ma2', 'ma-2'], // margin all 2
  ]
})
