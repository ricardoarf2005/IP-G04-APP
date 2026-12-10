import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'https://localhost:7223',
        changeOrigin: true,
        secure: false,
        configure(proxy) {
          proxy.on('error', (_err, _req, res) => {
            if (!res || typeof res.writeHead !== 'function' || res.writableEnded) {
              return
            }
            if (!res.headersSent) {
              res.writeHead(503, { 'Content-Type': 'application/json' })
            }
            res.end(
              JSON.stringify({
                code: 'API_UNAVAILABLE',
                message:
                  'Sem ligação à API. Verifique a sua ligação e tente novamente.',
              })
            )
          })
        },
      },
    },
  },
})
