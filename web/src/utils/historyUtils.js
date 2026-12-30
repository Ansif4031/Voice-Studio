import Fuse from 'fuse.js'
import { api } from './api.js'

export const PAGE_SIZE = 6

export const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
})

const sortComparators = {
  date: (a, b) => a.created.localeCompare(b.created) || a.id - b.id,
  name: (a, b) => collator.compare(a.name, b.name),
  duration: (a, b) => a.duration - b.duration,
}

export const LEGACY_SORTS = new Map([
  ['newest', 'date'],
  ['oldest', 'date'],
  ['az', 'name'],
  ['za', 'name'],
  ['longest', 'duration'],
  ['shortest', 'duration'],
])

// Read the paginated API once per History visit. Limit parallel requests and
// deduplicate by ID in case a recording arrives during the initial load.
export async function loadAllHistory() {
  const first = await api('history')
  const rows = new Map(first.items.map((item) => [item.id, item]))
  const pages = Math.ceil(first.total / PAGE_SIZE)
  for (let start = 2; start <= pages; start += 4) {
    const batch = Array.from(
      { length: Math.min(4, pages - start + 1) },
      (_, index) => api('history?page=' + (start + index)),
    )
    for (const data of await Promise.all(batch)) {
      for (const item of data.items) rows.set(item.id, item)
    }
  }
  return [...rows.values()].map((item) => ({
    ...item,
    unnamed: !item.name?.trim(),
    name: item.name?.trim() || 'Recording ' + item.id,
  }))
}

export function buildHistoryIndex(rows, voices) {
  const names = new Map(voices.map((v) => [v.id, v.name]))
  return new Fuse(
    rows.map((item) => ({ ...item, speaker: names.get(item.voice) })),
    {
      keys: [{ name: 'name', weight: 3 }, 'text', 'project', 'speaker'],
      ignoreLocation: true,
      ignoreFieldNorm: true,
      ignoreDiacritics: true,
      threshold: 0.32,
    },
  )
}

export function filterAndSortHistory({ rows, index, filters, ascending }) {
  const { q, project, voice, format, period, edits, sort } = filters
  const trimmedQ = q.trim()
  const relevance = Boolean(trimmedQ && !sort)

  const from = new Date()
  from.setHours(0, 0, 0, 0)
  if (period) {
    from.setDate(from.getDate() - Number(period) + 1)
  }

  // Keep numbered takes distinct even when their IDs differ by just one digit.
  const matches = /^\d+\.\d+$/.test(trimmedQ)
    ? rows.filter((item) => item.name.split(/\s+/, 1)[0] === trimmedQ)
    : trimmedQ
      ? index.search(trimmedQ).map((result) => result.item)
      : [...rows]

  const filtered = matches.filter(
    (item) =>
      (!project || String(item.project_id) === project) &&
      (!voice || voice === item.voice) &&
      (!format || format === item.format) &&
      (!period || new Date(item.created.replace(' ', 'T') + 'Z') >= from) &&
      (!edits || Boolean(item.version) === (edits === 'edited')),
  )

  if (relevance) {
    if (ascending) filtered.reverse()
  } else {
    const compare = sortComparators[sort || 'date']
    filtered.sort((a, b) => {
      if (sort === 'name' && a.unnamed !== b.unnamed) return a.unnamed ? 1 : -1
      const result = compare(a, b) || a.id - b.id
      return ascending ? result : -result
    })
  }

  return filtered
}
