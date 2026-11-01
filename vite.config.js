import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig(async ({ command }) => {
  const plugins = [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'icon.svg'],
      manifest: {
        name: 'Cloud Player',
        short_name: 'Player',
        description: 'Telegram cloud music player',
        theme_color: '#0d1220',
        background_color: '#0d1220',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
          },
        ],
      },
      devOptions: {
        enabled: command === 'serve',
      },
    }),
  ]

  if (command === 'serve') {
    // Use eval() to avoid bundling/resolving devtools during `vite build`.
    // (Some environments disallow dependency externalization that triggers extra resolution.)
    const { default: vueDevTools } = await (0, eval)('import("vite-plugin-vue-devtools")')
    plugins.push(vueDevTools())
  }

  return {
    plugins,
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  }
})
