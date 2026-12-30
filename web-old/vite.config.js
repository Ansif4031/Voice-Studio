import { defineConfig } from 'vite'
import { resolve } from 'node:path'

export default defineConfig({
  base: './',
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
  build: {
    rolldownOptions: {
      input: ['index', 'history', 'voices', 'projects'].map(page => resolve(import.meta.dirname, page + '.html')),
    },
  },
})
