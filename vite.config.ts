import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    VitePWA({
      // 'prompt'：有新版本時由使用者決定何時更新，絕不自動 reload。
      registerType: 'prompt',
      includeAssets: ['apple-touch-icon.png', 'icon.svg'],
      manifest: {
        name: '麻雀航空 Mahjong Airlines',
        short_name: '麻雀航空',
        description: '摸少一隻牌，睇多一個世界。',
        lang: 'zh-HK',
        start_url: '/',
        display: 'standalone',
        background_color: '#f7f6f0',
        theme_color: '#1e4d3b',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // Service Worker 只 cache App 靜態檔案，不處理任何使用者資料。
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png}'] },
    }),
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
