import dns from 'dns'

import { defineConfig } from 'vite'
import redwood from '@redwoodjs/vite'

// So that Vite will load on localhost instead of `127.0.0.1`.
// See: https://vitejs.dev/config/server-options.html#server-host.
dns.setDefaultResultOrder('verbatim')

export default defineConfig(async () => {
  const { default: UnoCSS } = await import('unocss/vite')
  
  return {
    plugins: [
      UnoCSS(),
      redwood(),
    ],
    server: {
      allowedHosts: ['.trycloudflare.com'],
    },
  }
})
