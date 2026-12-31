import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { localApi } from './server/dev.js'
import pkg from './package.json' with { type: 'json' }

const longLived = { statuses: [200] }

/**
 * The tafsir and the translation, each in one file that comes with the app itself, so both are there without a connection.
 * They are put together here from their surahs. The files of single surahs stay for versions before 2.8.2.
 */
mkdirSync('static/data/all', { recursive: true })
for (const [name, from] of [['tafsir', 'tafsir'], ['english', 'en/quran']]) {
  const surahs = Array.from({ length: 114 }, (_, i) => JSON.parse(readFileSync(`static/data/${from}/${i + 1}.json`, 'utf8')) as string[])
  writeFileSync(`static/data/all/${name}.json`, JSON.stringify(surahs))
}

export default defineConfig({
  define: { __VERSION__: JSON.stringify(pkg.version), __BUILT__: JSON.stringify(new Date().toISOString().slice(0, 10)) },
  // The app ships only what is in static/. The old scanned mushaf in public/ is never deployed.
  publicDir: 'static',
  // The 3D scene is one file of its own, fetched after the first screen is up.
  build: { chunkSizeWarningLimit: 650 },
  test: { include: ['tests/**/*.test.ts'], sequence: { concurrent: false } },
  plugins: [
    react(),
    localApi(),
    VitePWA({
      // The page decides when a new version takes over; see src/lib/update.ts.
      registerType: 'prompt',
      workbox: {
        clientsClaim: true,
        importScripts: ['push-sw.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,bin}', 'fonts/*.woff2', 'data/{layout,quran,adhkar,hadith,search}.json', 'data/en/{adhkar,hadith}.json', 'data/all/*.json', 'assets/*arabic*.woff2'],
        globIgnores: ['push-sw.js', 'apple-touch-icon-*.png'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Requests marked no-store come from src/lib/offline.ts, which keeps the files itself.
            urlPattern: ({ url, request }) => request.cache !== 'no-store' && (url.origin === 'https://verses.quran.foundation' || url.href.startsWith('https://cdn.jsdelivr.net/gh/quran/')),
            handler: 'CacheFirst',
            options: { cacheName: 'mushaf-fonts', expiration: { maxEntries: 1300 }, cacheableResponse: longLived },
          },
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/data/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'content', cacheableResponse: longLived },
          },
        ],
      },
      manifest: {
        id: '/',
        name: 'هداية',
        short_name: 'هداية',
        description: 'القرآن الكريم والأذكار ومواقيت الصلاة، وصحبة تذكّرك كل يوم.',
        lang: 'ar',
        dir: 'rtl',
        theme_color: '#2f6fb8',
        background_color: '#2f6fb8',
        display: 'standalone',
        start_url: '/',
        categories: ['lifestyle', 'education', 'books'],
        icons: [
          { src: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'المصحف', url: '/mushaf' },
          { name: 'الأذكار', url: '/adhkar' },
          { name: 'الصحبة', url: '/friends' },
        ],
      },
    }),
  ],
})
