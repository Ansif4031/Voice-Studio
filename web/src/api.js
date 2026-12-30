export const $ = selector => document.querySelector(selector)
export const params = new URLSearchParams(location.search)

export function report(message) {
  $('.note').textContent = message
}

export async function api(path, body, method = body ? 'POST' : 'GET') {
  const json = body && !(body instanceof FormData)
  const response = await fetch('/api/' + path, {
    method, signal: AbortSignal.timeout(path === "voices" && body ? 600000 : 30000), headers: json ? {'Content-Type':'application/json'} : {},
    body: json ? JSON.stringify(body) : body,
  })
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw Error('The local API is unavailable. Run ./start.sh and open the Studio address.')
  }
  const data = await response.json()
  if (!response.ok) throw Error(typeof data.detail === 'string' ? data.detail : 'Check the submitted fields.')
  return data
}

let player
export async function preview(voice, button) {
  if (player?.sourceButton === button) {
    player.pause()
    return
  }
  player?.pause()
  const audio = new Audio('/api/voices/' + voice + '/preview')
  player = audio
  audio.sourceButton = button
  const original = button.innerHTML
  button.textContent = '…'
  button.title = 'Stop preview'
  const reset = () => {
    button.innerHTML = original
    button.title = 'Preview'
    if (player === audio) player = null
  }
  audio.onpause = reset
  audio.onended = reset
  try {
    await audio.play()
    button.textContent = 'Ⅱ'
  } catch {
    reset()
    report('Preview unavailable. Check the voice download and try again.')
  }
}

export async function generateSpeech(path, body) {
  const modal = document.createElement('dialog')
  modal.className = 'generating'
  modal.setAttribute('aria-labelledby', 'generation-title')
  modal.innerHTML = `
    <div class="sound-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
    <h2 id="generation-title" role="status">Preparing speech…</h2>
    <p>Please wait while we create your audio.</p>`
  modal.oncancel = event => event.preventDefault()
  document.body.append(modal)
  modal.showModal()
  try {
    const { id } = await api(path, body)
    const title = modal.querySelector('h2')
    while (true) {
      const job = await api('drafts/' + id)
      if (job.status === 'ready') return job
      if (job.status === 'failed') throw Error(job.error || 'Generation failed. Please try again.')
      const status = job.status === 'queued' ? 'Waiting in queue…' : 'Generating speech…'
      if (title.textContent !== status) title.textContent = status
      await new Promise(resolve => setTimeout(resolve, 1000))
    }
  } finally {
    modal.close()
    modal.remove()
  }
}

export function reviewRecording(job, editing) {
  const dialog = document.createElement('dialog')
  dialog.className = 'recording-preview'
  dialog.setAttribute('aria-labelledby', 'preview-title')
  dialog.innerHTML = `
    <form>
      <h2 id="preview-title">Preview recording</h2>
      <p>Listen before saving. This preview expires in 30 minutes.</p>
      <audio controls preload="auto"></audio>
      <a download="preview.${job.format}">Download ${job.format.toUpperCase()}</a>
      <label for="recording-name">Recording name</label>
      <input id="recording-name" required maxlength="100" placeholder="e.g. Episode 1 intro" autocomplete="off">
      <p role="alert"></p>
      <footer>
        <button type="button">Discard</button>
        <button type="submit" class="primary">Save recording</button>
      </footer>
    </form>`
  document.body.append(dialog)
  const path = 'drafts/' + job.id
  const audio = dialog.querySelector('audio')
  const download = dialog.querySelector('a')
  const form = dialog.querySelector('form')
  const name = dialog.querySelector('input')
  const error = dialog.querySelector('[role=alert]')
  if (editing) {
    name.value = editing.name || ''
    dialog.querySelector('h2').textContent = 'Preview changes'
    dialog.querySelector('p').textContent = 'Saving replaces the current audio. Undo keeps the previous script and settings only.'
    dialog.querySelector('[type=submit]').textContent = 'Replace recording'
  }
  audio.src = download.href = '/api/' + path + '/audio'
  dialog.oncancel = event => event.preventDefault()
  dialog.showModal()

  return new Promise(resolve => {
    async function finish(save) {
      if (save && !name.value.trim()) {
        error.textContent = 'Enter a recording name.'
        name.focus()
        return
      }
      audio.pause()
      for (const field of form.elements) field.disabled = true
      try {
        let saved = null
        if (!save) {
          await api(path, undefined, 'DELETE')
        } else if (editing) {
          saved = await api('generations/' + editing.id + '/replace/' + job.id,
            {name: name.value.trim(), version: editing.version}, 'PUT')
        } else {
          saved = await api(path + '/save', {name: name.value.trim()})
        }
        dialog.close()
        dialog.remove()
        resolve(saved)
      } catch (failure) {
        error.textContent = failure.message
        for (const field of form.elements) field.disabled = false
        if (!save) {
          dialog.close()
          dialog.remove()
          report('Preview unavailable. Temporary files expire automatically.')
          resolve(null)
        }
      }
    }
    form.onsubmit = event => {
      event.preventDefault()
      finish(true)
    }
    dialog.querySelector('[type=button]').onclick = () => finish(false)
  })
}
