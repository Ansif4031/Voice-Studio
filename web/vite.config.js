import react from '@vitejs/plugin-react'
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

const spaRoutes = ['projects', 'voices', 'history']

function staticSpaFallback() {
  return {
    name: 'static-spa-fallback',
    closeBundle() {
      const distDir = resolve(import.meta.dirname, 'dist')
      const indexFile = resolve(distDir, 'index.html')
      if (!existsSync(indexFile)) return
      for (const route of spaRoutes) {
        const routeDir = resolve(distDir, route)
        mkdirSync(routeDir, { recursive: true })
        copyFileSync(indexFile, resolve(routeDir, 'index.html'))
        copyFileSync(indexFile, resolve(distDir, `${route}.html`))
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react(), staticSpaFallback()],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8000',
    },
  },
})
