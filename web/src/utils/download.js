import { Zip, ZipPassThrough } from 'fflate'
import { api } from './api.js'

function filename(value, fallback) {
  const clean = value?.replace(/[^\p{L}\p{N}\p{M} _()-]+/gu, '_').trim()
  return Array.from(clean || fallback).slice(0, 55).join('')
}

async function fetchProjectRecordings(projectId) {
  const files = new Map()
  let total
  for (let page = 1; ; page++) {
    const data = await api(`history?project_id=${projectId}&page=${page}`)
    total ??= data.total
    if (data.total !== total || (!data.items.length && files.size < total)) {
      throw new Error('Project changed. Refresh and try again.')
    }
    for (const row of data.items) {
      if (row.project_id !== projectId || files.has(row.id)) {
        throw new Error('Project changed. Refresh and try again.')
      }
      files.set(row.id, row)
    }
    if (files.size >= total) break
  }
  return [...files.values()].reverse().filter((row) => row.status === 'ready')
}

export async function downloadProject(project, onProgress) {
  const rows = await fetchProjectRecordings(project.id)
  if (!rows.length) {
    throw new Error('No completed recordings to download.')
  }
  const chunks = []
  const archive = new Zip((error, chunk) => {
    if (error) throw error
    chunks.push(chunk)
  })
  try {
    for (const [index, row] of rows.entries()) {
      onProgress(index + 1, rows.length)
      const response = await fetch('/api/audio/' + row.id)
      if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) {
        throw new Error('A recording is unavailable. No archive was downloaded.')
      }
      const label = filename(row.name, 'Recording ' + row.id)
      const number = String(index + 1).padStart(3, '0')
      const entry = new ZipPassThrough(`${number} - ${label}.${row.format}`)
      archive.add(entry)
      const reader = response.body.getReader()
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        entry.push(value)
      }
      entry.push(new Uint8Array(), true)
    }
    archive.end()
  } catch (error) {
    archive.terminate()
    throw error
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(chunks, { type: 'application/zip' }))
  link.download = filename(project.name, 'Project ' + project.id) + '.zip'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
