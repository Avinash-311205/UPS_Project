import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const apiBaseUrl = (process.env.VITE_API_BASE_URL || env.VITE_API_BASE_URL || '').trim()

  if (command === 'build' && mode === 'production') {
    if (!apiBaseUrl || !/^https?:\/\//i.test(apiBaseUrl) || apiBaseUrl.startsWith('VITE_API_BASE_URL=')) {
      const message =
        '[vite build] VITE_API_BASE_URL is missing or invalid. Production builds require a full http(s) backend URL (e.g. https://resiliencexbackend.onrender.com) for both Production and Preview deployments.'
      if (process.env.VERCEL === '1') {
        throw new Error(message)
      }
      console.warn(`\n⚠ ${message}\n`)
    }
  }

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': {
          target: 'http://localhost:5123',
          changeOrigin: true,
          secure: false,
        },
      },
    },
  }
})

