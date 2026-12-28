import { $, api, generateSpeech, params, preview } from './api.js'

function filterVoices(voices) {
  const form = $('.voice-filters')
  const { q, gender, source, sort } = form.elements
  q.value = params.get('q') || ''
  for (const field of [gender, source, sort]) {
    field.value = params.get(field.name) || ''
    if (field.selectedIndex < 0) field.selectedIndex = 0
    field.onchange = () => form.requestSubmit()
  }
  const term = q.value.trim().toLowerCase()
  const matches = voices.filter(voice =>
    (!source.value || source.value === voice.kind) &&
    (!gender.value || gender.value === voice.gender) &&
    (voice.name.toLowerCase().includes(term) || voice.id.includes(term)))
  if (sort.value) {
    const direction = sort.value === 'asc' ? 1 : -1
    matches.sort((a, b) => direction * a.name.localeCompare(b.name) )
  }
  return matches
}

export async function renderList(current, icon) {
  const library = current === 'voices'
  const selected = $('#project')?.value || ''
  const requested = Number(params.get('page'))
  const page = Number.isInteger(requested) && requested > 0 ? requested : 1
  const results = $('#results')
  const offset = (page - 1) * 6
  const voices = await api('voices')
  const matches = library ? filterVoices(voices) : []
  const filter = selected ? '&project_id=' + selected : ''
  const {total, items} = library ? {total: matches.length, items: matches.slice(offset, offset + 6)}
    : await api('history?page=' + page + filter)
  const pages = Math.ceil(total / 6)
  $('#count').textContent = items.length ? `${offset+1}–${offset+items.length} of ${total}` : '0 results'
  if (!items.length) {
    results.innerHTML = library
      ? '<div class="empty">No matching voices.<a href="./voices.html">Clear filters</a></div>'
      : `<div class="empty">No entries here yet.
      <a href="./index.html${selected ? '?project=' + selected : ''}">Open Studio</a></div>`
    return
  }
  if (library) results.className = 'voices'
  let pending = false
  const draft = JSON.parse(sessionStorage.getItem('studio.draft') || '{}')
  for (const item of items) {
    const row = document.createElement('div')
    results.append(row)
    if (library) {
      row.className = 'person'
      const active = item.id === (draft.voice || 'af_heart')
      row.innerHTML = `<b class="orb"></b>
        <div><span></span><small>${item.gender} · ${item.kind === "pack" ? "Pack" : item.kind === "reference" ? "Recording" : "US English"}</small></div>
        <button aria-label="Preview">${icon('play')}</button>
        <a class="apply" href="./index.html?voice=${item.id}">${active ? icon('check')+'Selected' : 'Apply'}</a>`
      row.querySelector('span').textContent = item.name
      if (item.kind === 'builtin') row.querySelector('.orb').classList.add(item.name)
      row.querySelector('button').setAttribute('aria-label', 'Preview ' + item.name)
      row.querySelector('button').onclick = event => preview(item.id, event.currentTarget)
      continue
    }
    row.className = 'row'
    const voice = voices.find(v => v.id === item.voice)
    const ready = item.status === 'ready'
    const working = ['queued', 'running'].includes(item.status)
    pending ||= working
    row.innerHTML = `<div class="name"><span></span><small></small>
      <a class="tag" href="?project=${item.project_id}">${icon('folder')}<span></span></a></div>
      <div class="person"><b class="orb"></b><div><span></span><small>${item.speed}× · ${item.format.toUpperCase()}</small></div></div>
      ${ready ? `<audio controls preload="metadata" src="/api/audio/${item.id}"></audio>` : '<div class="progress"></div>'}
      <div class="actions">
        <a href="./index.html?edit=${item.id}" title="Edit script and settings" aria-label="Edit">${icon('square-pen')}</a>
        <button title="Regenerate" aria-label="Regenerate" ${working?'disabled':''}>${icon('refresh-cw')}</button>
        ${ready ? `<a href="/api/audio/${item.id}" download="speech-${item.id}.${item.format}" title="Download" aria-label="Download">${icon('download')}</a>` : ''}
        <button class="remove" title="Delete recording" aria-label="Delete recording" ${working?'disabled':''}>${icon('trash-2')}</button>
      </div>`
    row.querySelector('.person span').textContent = voice.name
    if (voice.kind === 'builtin') row.querySelector('.orb').classList.add(voice.name)
    row.querySelector('.name > span').textContent = item.text.slice(0,80)
    row.querySelector('.name small').textContent = new Date(item.created.replace(' ','T')+'Z').toLocaleString()
    row.querySelector('.tag span').textContent = item.project
    if (!ready) row.querySelector('.progress').textContent = item.error || item.status + '…'
    row.querySelector('.remove').onclick = () => {
      const dialog = $('#delete-recording')
      const cancel = dialog.querySelector('button')
      const confirm = dialog.querySelector('.primary')
      const error = dialog.querySelector('[role=alert]')
      error.textContent = ''
      dialog.querySelector('blockquote').textContent = item.text.slice(0, 120)
      cancel.onclick = () => dialog.close()
      dialog.oncancel = event => { if (confirm.disabled) event.preventDefault() }
      confirm.onclick = async () => {
        confirm.disabled = cancel.disabled = true
        try {
          row.querySelector('audio')?.pause()
          await api('history/' + item.id, undefined, 'DELETE')
          if (items.length === 1 && page > 1) params.set('page', page - 1)
          location.replace('./history.html' + (params.size ? '?' + params : ''))
        } catch (failure) {
          error.textContent = failure.message
          confirm.disabled = cancel.disabled = false
        }
      }
      dialog.showModal()
    }
    row.querySelector('button').onclick = async event => {
      const button = event.currentTarget
      button.disabled = true
      try {
        await generateSpeech('history/' + item.id + '/regenerate', {})
        location.assign('./history.html?project=' + item.project_id)
      } finally {
        button.disabled = false
      }
    }
  }
  if (pending) {
    const timer = setInterval(() => {
      if (!$('dialog[open]') && ![...document.querySelectorAll('audio')].some(audio => !audio.paused)) {
        clearInterval(timer)
        location.reload()
      }
    }, 3500)
  }
  const query = library ? new URLSearchParams(new FormData($('.voice-filters'))) : new URLSearchParams()
  if (selected) query.set('project', selected)
  const link = (n, text, label) => n < 1 || n > pages
    ? `<button disabled aria-label="${label}">${text}</button>`
    : `<a href="?page=${n}${query.size ? '&' + query.toString() : ''}" aria-label="${label}" ${page === n ? 'aria-current="page"' : ''}>${text}</a>`
  const start = Math.max(1, Math.min(page-1, pages-2))
  $('.pager').innerHTML = link(page-1, icon('chevron-left'), 'Previous page')
    + Array.from({length:Math.min(3,pages)}, (_, i) => link(start+i,start+i,'Page '+(start+i))).join('')
    + link(page+1, icon('chevron-right'), 'Next page')
}
