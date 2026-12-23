import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// In development the API is proxied, so the browser sees one origin, exactly as on
// Vercel (which rewrites /api, /admin and /static to Django). Session and CSRF
// cookies then behave the same locally and in production.
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:8000'
const toDjango = { target: apiTarget, changeOrigin: false }

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': toDjango,
      '/admin': toDjango,
      '/static': toDjango,
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    // ECharts is one lazily loaded ~650 kB chunk used only by the analytics pages
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        // Long-lived vendor chunks: app deploys don't invalidate them
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (/[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return 'react'
          if (/[\\/]node_modules[\\/](gsap|@gsap)[\\/]/.test(id)) return 'gsap'
          if (id.includes('@radix-ui')) return 'radix'
          return undefined
        },
      },
    },
  },
})
