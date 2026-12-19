import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['samples/*.csv', 'sample-data.csv'],
      manifest: {
        name: 'human-loop-report-generator',
        short_name: 'human-loop',
        description:
          'Local-first human-in-the-loop report generator: CSV → szkic automatu → kolejka zatwierdzeń → audit trail → PDF/CSV/JSON.',
        theme_color: '#1e3a8a',
        background_color: '#f8fafc',
        display: 'standalone',
        start_url: '/',
        icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,csv}'],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      // Kolejność ma znaczenie: bardziej szczegółowe klucze przed gołym '@human-loop/ui'.
      '@human-loop/ui/utils': fileURLToPath(new URL('./packages/human-loop-ui/src/utils.ts', import.meta.url)),
      '@human-loop/ui/types': fileURLToPath(new URL('./packages/human-loop-ui/src/types.ts', import.meta.url)),
      '@human-loop/ui': fileURLToPath(new URL('./packages/human-loop-ui/src/index.ts', import.meta.url)),
    },
  },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          motion: ['framer-motion'],
          charts: ['recharts'],
        },
      },
    },
  },
});
