import { $, api, generateSpeech, params, preview, report } from './api.js'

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
  const data = edit ? await api('generations/' + encodeURIComponent(edit))
    : JSON.parse(sessionStorage.getItem('studio.draft') || '{}')
  script.value = data.text || ''
  voice.value = params.get('voice') || data.voice || 'af_heart'
  if (!voice.value) voice.selectedIndex = 0
  speed.value = data.speed || 1
  pitch.value = data.pitch || 0
  format.value = data.format || 'wav'
  project.value = params.get('project') || data.project_id || ''
  if (!project.value) project.selectedIndex = 0

  const settings = () => ({
    text: script.value, voice: voice.value, speed: Number(speed.value),
    pitch: Number(pitch.value), format: format.value, project_id: Number(project.value)
  })
  function update() {
    sessionStorage.setItem('studio.draft', JSON.stringify(settings()))
    const words = script.value.match(/\S+/g)?.length || 0
    $('.stats').textContent = script.value.length + ' / 10,000 characters · ~' + Math.ceil(words / (2.5 * speed.value)) + ' sec'
    $('label[for=speed] mark').textContent = Number(speed.value).toFixed(1) + '×'
    $('label[for=pitch] mark').textContent = pitch.value + ' semitones'
    for (const input of [speed, pitch]) {
      const percent = (input.value - input.min) / (input.max - input.min) * 100
      input.style.background = 'linear-gradient(to right,var(--purple) ' + percent + '%,#e8e7f1 0)'
    }
  }
  for (const field of [script, voice, speed, pitch, format, project]) field.oninput = field.onchange = update
  update()
  $('#preview').onclick = event => preview(voice.value, event.currentTarget)
  $('.settings .bar button').onclick = () => {
    voice.value = 'af_heart'
    pitch.value = 0
    speed.value = 1
    format.value = 'wav'
    update()
  }
  $('.editor .outline').onclick = () => {
    if (script.value.length > 9991) return report('No room for another pause.')
    script.setRangeText(' [pause] ', script.selectionStart, script.selectionEnd, 'end')
    script.focus()
    update()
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
      output.innerHTML = `<audio controls src="/api/audio/${job.id}"></audio>
        <a download="speech-${job.id}.${job.format}" href="/api/audio/${job.id}">Download ${job.format.toUpperCase()}</a>
        <a href="./history.html?project=${job.project_id}">View history</a>`
    } catch (error) {
      output.textContent = error.message
    } finally {
      generate.disabled = false
    }
  }
}
