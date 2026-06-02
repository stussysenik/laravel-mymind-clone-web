import {
  defineConfig,
  presetUno,
  presetAttributify,
  presetIcons,
  presetTypography,
  presetWebFonts,
  transformerDirectives,
  transformerVariantGroup,
} from 'unocss'

export default defineConfig({
  presets: [
    presetUno(),
    presetAttributify(),
    presetIcons({
      scale: 1.2,
      warn: true,
    }),
    presetTypography(),
    presetWebFonts({
      fonts: {
        sans: 'Inter:400,500,600,700',
        serif: 'Libre Baskerville:400,700',
        mono: 'JetBrains Mono',
      },
    }),
  ],
  transformers: [
    transformerDirectives(),
    transformerVariantGroup(),
  ],
  theme: {
    colors: {
      'orange-highlight': '#FF6B4A',
    }
  },
  shortcuts: [
    // Tachyons-like shortcuts
    ['pa0', 'p-0'], ['pa1', 'p-1'], ['pa2', 'p-2'], ['pa3', 'p-3'], ['pa4', 'p-4'], ['pa5', 'p-5'],
    ['ma0', 'm-0'], ['ma1', 'm-1'], ['ma2', 'm-2'], ['ma3', 'm-3'], ['ma4', 'm-4'], ['ma5', 'm-5'],
    ['ba', 'border-1'], ['br1', 'rounded-sm'], ['br2', 'rounded'], ['br3', 'rounded-lg'],
    ['db', 'block'], ['dib', 'inline-block'], ['di', 'inline'],
    ['tc', 'text-center'], ['tl', 'text-left'], ['tr', 'text-right'],
    ['fw1', 'font-100'], ['fw2', 'font-200'], ['fw3', 'font-300'], ['fw4', 'font-400'], ['fw5', 'font-500'], ['fw6', 'font-600'], ['fw7', 'font-700'],
  ]
})
