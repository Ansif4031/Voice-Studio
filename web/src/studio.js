import { setupPresets } from './presets.js'
import { $, api, generateSpeech, reviewRecording, params, preview, report } from './api.js'

export async function studio() {
  const script = $('#script')
  const voice = $('#voice')
  const speed = $('#speed')
  const pitch = $('#pitch')
  const project = $('#project')
  const format = $('#format')
  const generate = $('.editor .primary')
  const output = $('#output')
  const voices = await api('voices')
  for (const v of voices) voice.add(new Option(v.name + ' · ' + v.gender, v.id))
  const edit = params.get('edit')
  const recording = edit ? await api('generations/' + encodeURIComponent(edit)) : null
  const storageKey = edit ? 'studio.edit.' + recording.id : 'studio.draft'
  const cached = JSON.parse(sessionStorage.getItem(storageKey) || '{}')
  const returning = recording && params.has('voice') && cached.version === recording.version
  const data = returning ? cached : recording || cached
  let undoing = returning && cached.undoing
  let proposedName = returning ? cached.name : recording?.name
  function loadSettings(values) {
    script.value = values.text || ''
    voice.value = values.voice || 'af_heart'
    if (!voice.value) voice.selectedIndex = 0
    speed.value = values.speed || 1
    pitch.value = values.pitch || 0
    format.value = values.format || 'wav'
    project.value = values.project_id || ''
    if (!project.value && recording) project.value = recording.project_id
    if (!project.value) project.selectedIndex = 0
  }
  loadSettings(data)
  if (params.has('voice') && voices.some(v => v.id === params.get('voice'))) voice.value = params.get('voice')
  if (!edit && params.has('project')) project.value = params.get('project')
  if (edit) {
    $('.fields a').href = './voices.html?edit=' + recording.id
    history.replaceState(null, '', './index.html?edit=' + recording.id)
  }

  const voiceSettings = () => ({
    voice: voice.value, speed: Number(speed.value),
    pitch: Number(pitch.value), format: format.value
  })
  const settings = () => ({...voiceSettings(), text: script.value, project_id: Number(project.value)})
  let syncPreset
  function update() {
    syncPreset?.()
    const draft = settings()
    if (recording) {
      Object.assign(draft, {version: recording.version, name: proposedName, undoing})
      $('#editing').hidden = false
      $('#editing strong').textContent = 'Editing · ' + (recording.name || 'Recording ' + recording.id)
      $('#editing small').textContent = undoing
        ? 'Previous settings loaded. Generate speech and replace to restore them.'
        : 'Changes are only saved when you replace the recording.'
      $('#undo-edit').hidden = !recording.version
      $('#undo-edit').lastChild.textContent = undoing ? 'Use current settings' : 'Undo last edit'
    }
    sessionStorage.setItem(storageKey, JSON.stringify(draft))
    let seconds = 0
    const spoken = script.value.replace(/\[(short pause|pause|long pause)\]/gi, (_, pause) => {
      seconds += {'short pause': .25, pause: .5, 'long pause': 1.5}[pause.toLowerCase()]
      return ' '
    }).replace(/\[\/?(?:curious|excited|happy|sad|serious|suspense|calm|angry|whisper)\]/gi, ' ')
    const words = spoken.match(/\S+/g)?.length || 0
    $('.stats').textContent = script.value.length + ' / 10,000 characters · ~' + Math.ceil(seconds + words / (2.5 * speed.value)) + ' sec'
    $('label[for=speed] mark').textContent = Number(speed.value).toFixed(1) + '×'
    $('label[for=pitch] mark').textContent = pitch.value + ' semitones'
    for (const input of [speed, pitch]) {
      const percent = (input.value - input.min) / (input.max - input.min) * 100
      input.style.background = 'linear-gradient(to right,var(--purple) ' + percent + '%,#e8e7f1 0)'
    }
  }
  for (const field of [script, voice, speed, pitch, format, project]) field.oninput = field.onchange = update
  update()
  if (edit && recording.version) {
    $('#undo-edit').onclick = async () => {
      const values = undoing ? recording : await api('generations/' + recording.id + '/previous')
      undoing = !undoing
      proposedName = values.name || recording.name
      loadSettings(values)
      $('#preset').value = ''
      update()
    }
    if (params.has('undo')) await $('#undo-edit').onclick()
  }
  $('#preview').onclick = event => preview(voice.value, event.currentTarget)
  $('.settings .bar button').onclick = () => {
    $('#preset').value = ''
    voice.value = 'af_heart'
    pitch.value = 0
    speed.value = 1
    format.value = 'wav'
    update()
  }
  function insert(menu) {
    const tag = menu.value.toLowerCase()
    const emotion = menu.id === 'insert-emotion'
    const end = script.selectionEnd
    const start = emotion ? script.selectionStart : end
    const selected = script.value.slice(start, end)
    const opening = '[' + tag + ']'
    const text = emotion ? opening + selected + '[/' + tag + ']' : ' ' + opening + ' '
    if (script.value.length - selected.length + text.length > script.maxLength) {
      return report('Not enough space for this tag.')
    }
    script.setRangeText(text, start, end, 'end')
    script.focus()
    if (emotion && !selected) script.setSelectionRange(start + opening.length, start + opening.length)
    report('')
    update()
  }
  for (const menu of document.querySelectorAll('.insert-pair select')) {
    const button = menu.nextElementSibling
    button.disabled = !menu.value
    menu.onchange = () => { button.disabled = !menu.value }
    button.onclick = () => insert(menu)
  }
  $('.editor .actions button:last-child').onclick = () => {
    script.value = ''
    update()
    script.focus()
  }
  $('.editor .actions button').onclick = () => $('#upload').click()
  $('#upload').onchange = async event => {
    const body = new FormData()
    body.append('file', event.target.files[0])
    event.target.value = ''
    script.value = (await api('upload', body)).text
    update()
    report('Script imported.')
  }
  generate.onclick = async () => {
    if (!project.reportValidity()) return
    if (!script.value.trim()) return script.focus()
    generate.disabled = true
    output.replaceChildren()
    report('')
    try {
      const job = await generateSpeech('generate', settings())
      const saved = await reviewRecording(job, edit ? {...recording, name: proposedName} : null)
      if (!saved) return
      if (edit) {
        sessionStorage.removeItem(storageKey)
        location.replace('./history.html?project=' + saved.project_id)
        return
      }
      output.innerHTML = `<strong></strong><audio controls src="/api/audio/${saved.id}"></audio>
        <a download href="/api/audio/${saved.id}">Download ${job.format.toUpperCase()}</a>
        <a href="./history.html?project=${saved.project_id}">View history</a>`
      output.querySelector('strong').textContent = saved.name
      output.querySelector('a').download = saved.name + '.' + job.format
    } catch (error) {
      output.textContent = error.message
    } finally {
      generate.disabled = false
    }
  }
  syncPreset = await setupPresets(voiceSettings, update)
}
