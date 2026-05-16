import type { StorybookConfig } from '@storybook/react-vite'
import path from 'node:path'
import type { PluginOption } from 'vite'

const config = {
  framework: '@storybook/react-vite',
  stories: ['../src/**/*.stories.@(js|jsx|ts|tsx|mdx)'],
  addons: ['@storybook/addon-essentials'],
  viteFinal: async (config) => {
    // Flatten and remove RedwoodJS vite plugins that inject entry.client.tsx
    const flatPlugins = ([] as PluginOption[]).concat(
      (config.plugins || []) as PluginOption[]
    )
    config.plugins = flatPlugins.filter((plugin) => {
      if (!plugin || typeof plugin !== 'object') return true
      const name = 'name' in plugin ? String(plugin.name) : ''
      return (
        !name.includes('redwood') &&
        !name.includes('rw-')
      )
    })

    config.resolve = config.resolve || {}
    config.resolve.alias = {
      ...config.resolve.alias,
      src: path.resolve(__dirname, '../src'),
    }

    return config
  },
} satisfies StorybookConfig

export default config
