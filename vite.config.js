import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Китобхонаҳои калон дар файлҳои алоҳида: браузер онҳоро як бор нигоҳ медорад
        // ва пас аз навсозии сайт аз нав бор намекунад
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          // react-pdf/pdfjs ба ин ҷо дохил намешаванд: онҳо худ бо саҳифаи хониш (BookRead) бор мешаванд
          if (/node_modules\/(@firebase\/firestore|firebase\/firestore)/.test(id)) return 'firebase-firestore'
          if (/node_modules\/(@firebase\/auth|firebase\/auth)/.test(id)) return 'firebase-auth'
          if (/node_modules\/(@firebase|firebase)\//.test(id)) return 'firebase-core'
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler|@remix-run)\//.test(id)) return 'react'
        }
      }
    }
  },
  optimizeDeps: {
    include: ['react-pdf'],
  },
  server: {
    port: 5175,
    proxy: {
      '/api/firebase-storage': {
        target: 'https://firebasestorage.googleapis.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/firebase-storage/, ''),
        configure: (proxy, _options) => {
          proxy.on('proxyReq', (proxyReq, req, _res) => {
            proxyReq.setHeader('Origin', 'https://firebasestorage.googleapis.com')
            proxyReq.setHeader('Referer', 'https://firebasestorage.googleapis.com')
          })
          proxy.on('proxyRes', (proxyRes, req, _res) => {
            proxyRes.headers['Access-Control-Allow-Origin'] = '*'
            proxyRes.headers['Access-Control-Allow-Methods'] = 'GET, OPTIONS'
            proxyRes.headers['Access-Control-Allow-Headers'] = '*'
          })
        }
      }
    }
  }
})


