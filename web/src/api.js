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
      const job = await api('generations/' + id)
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
