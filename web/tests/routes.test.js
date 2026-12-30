import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'

test('Studio pages render on direct visits and trailing-slash reloads', async () => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  try {
    const { default: App } = await server.ssrLoadModule('/src/App.jsx')
    const routes = {
      studio: ['/'],
      'projects-page': ['/projects', '/projects/'],
      'voices-page': ['/voices', '/voices/'],
      'history-page': ['/history?project=2', '/history/?project=2'],
    }
    for (const [page, variants] of Object.entries(routes)) {
      for (const entry of variants) {
        const html = renderToString(
          createElement(MemoryRouter, { initialEntries: [entry] }, createElement(App)),
        )
        assert.ok(html.includes(`id="${page}"`), entry)
      }
    }
  } finally {
    await server.close()
  }
})
