import Fuse from 'fuse.js'
import { $, api, params } from './api.js'

// Read the paginated API once per History visit. Limit parallel requests and
// deduplicate by ID in case a recording arrives during the initial load.
async function loadHistory() {
  const first = await api('history')
  const rows = new Map(first.items.map(item => [item.id, item]))
  const pages = Math.ceil(first.total / 6)
  for (let start = 2; start <= pages; start += 4) {
    const batch = Array.from({length: Math.min(4, pages - start + 1)},
      (_, index) => api('history?page=' + (start + index)))
    for (const data of await Promise.all(batch)) {
      for (const item of data.items) rows.set(item.id, item)
    }
  }
  return [...rows.values()].map(item => ({
    ...item, unnamed: !item.name?.trim(), name: item.name?.trim() || 'Recording ' + item.id
  }))
}

const collator = new Intl.Collator(undefined, {numeric:true, sensitivity:'base'})
const order = {
  date: (a,b) => a.created.localeCompare(b.created) || a.id - b.id,
  name: (a,b) => collator.compare(a.name, b.name),
  duration: (a,b) => a.duration - b.duration,
}
const previousSorts = new Map([
  ['newest', 'date'], ['oldest', 'date'], ['az', 'name'], ['za', 'name'],
  ['longest', 'duration'], ['shortest', 'duration']
])

export async function setupHistory(voices, show) {
  const form = $('.history-filters')
  const fields = form.elements
  const names = new Map(voices.map(v => [v.id, v.name]))
  for (const voice of [...voices].sort((a,b) => collator.compare(a.name,b.name))) {
    fields.voice.add(new Option(voice.name, voice.id))
  }
  for (const field of fields) {
    if (!field.name) continue
    field.value = params.get(field.name) || ''
    if (field.selectedIndex === -1) field.selectedIndex = 0
  }
  const previous = params.get('sort')
  if (previousSorts.has(previous)) fields.sort.value = previousSorts.get(previous)
  const direction = $('#direction')
  let ascending = params.get('dir') === 'asc' ||
    (!params.has('dir') && ['az','oldest','shortest','name'].includes(previous))
  form.onsubmit = event => event.preventDefault()
  const rows = await loadHistory()
  const index = new Fuse(rows.map(item => ({...item, speaker:names.get(item.voice)})), {
    keys: [{name:'name', weight:3}, 'text', 'project', 'speaker'],
    ignoreLocation:true, ignoreFieldNorm:true, ignoreDiacritics:true, threshold:.32
  })

  function render(requested = 1) {
    const query = new URLSearchParams()
    for (const [key,value] of new FormData(form)) {
      if (value.trim()) query.set(key,value.trim())
    }
    const {q, project, voice, format, period, edits, sort} = Object.fromEntries(query)
    const relevance = q && !sort
    fields.sort.options[0].textContent = q ? 'Relevance' : 'Date'
    fields.sort.options[0].hidden = !q && !!sort
    fields.sort.options[1].hidden = !q && !sort
    if (sort || ascending) query.set('dir', ascending ? 'asc' : 'desc')
    direction.disabled = false
    direction.title = ascending ? 'Ascending · switch to descending' : 'Descending · switch to ascending'
    direction.setAttribute('aria-label', direction.title)
    const icon = sort === 'name'
      ? (ascending ? 'arrow-down-a-z' : 'arrow-down-z-a')
      : (ascending ? 'arrow-up-narrow-wide' : 'arrow-down-wide-narrow')
    direction.innerHTML = `<i data-lucide="${icon}" aria-hidden="true"></i>`
    const from = new Date()
    from.setHours(0,0,0,0)
    if (period) from.setDate(from.getDate() - Number(period) + 1)
    // Keep numbered takes distinct even when their IDs differ by just one digit.
    const matches = /^\d+\.\d+$/.test(q)
      ? rows.filter(item => item.name.split(/\s+/, 1)[0] === q)
      : q ? index.search(q).map(result => result.item) : rows
    const filtered = matches.filter(item =>
      (!project || String(item.project_id) === project) &&
      (!voice || voice === item.voice) &&
      (!format || format === item.format) &&
      (!period || new Date(item.created.replace(' ','T')+'Z') >= from) &&
      (!edits || Boolean(item.version) === (edits === 'edited')))
    if (relevance) {
      if (ascending) filtered.reverse()
    } else {
      const compare = order[sort || 'date']
      filtered.sort((a,b) => {
        if (sort === 'name' && a.unnamed !== b.unnamed) return a.unnamed ? 1 : -1
        const result = compare(a,b) || a.id - b.id
        return ascending ? result : -result
      })
    }
    const page = Math.max(1, Math.min(requested, Math.ceil(filtered.length / 6)))
    const url = new URLSearchParams(query)
    if (page > 1) url.set('page',page)
    window.history.replaceState(null, '', location.pathname + (url.size ? '?' + url : ''))
    show(filtered.slice((page-1)*6,page*6), filtered.length, page, query)
  }

  let timer
  function refresh() {
    clearTimeout(timer)
    render()
  }
  fields.q.oninput = () => {
    clearTimeout(timer)
    timer = setTimeout(refresh, 200)
  }
  for (const select of form.querySelectorAll('select')) select.onchange = refresh
  form.onsubmit = event => { event.preventDefault(); refresh() }
  fields.sort.onchange = () => {
    ascending = fields.sort.value === 'name'
    refresh()
  }
  direction.onclick = () => {
    ascending = !ascending
    refresh()
  }
  form.onreset = () => {
    ascending = false
    setTimeout(refresh, 0)
  }
  $('.pager').onclick = event => {
    const link = event.target.closest('a')
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    render(Number(new URL(link.href).searchParams.get('page')))
    form.scrollIntoView({block:'start'})
  }
  render(Number.parseInt(params.get('page'),10) || 1)
}
