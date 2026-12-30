import { $, api } from './api.js'

export async function setupPresets(settings, update) {
  const picker = $('#preset')
  const status = $('#preset-status')
  const dialog = $('#preset-dialog')
  const form = dialog.querySelector('form')
  const name = $('#preset-name')
  const save = $('#save-preset')
  const edit = $('#edit-preset')
  const remove = $('#delete-preset')
  const submit = form.querySelector('[type=submit]')
  const error = form.querySelector('[role=alert]')
  let presets = await api('presets')
  const selected = () => presets.find(p => String(p.id) === picker.value)
  const matches = p => Object.entries(settings()).every(([key, value]) => p[key] === value)

  function sync() {
    const current = selected()
    edit.disabled = remove.disabled = !current
    status.textContent = current && !matches(current) ? 'Modified · Update to save changes' : ''
  }

  function populate(id) {
    picker.replaceChildren(new Option('Custom settings', ''))
    presets.sort((a, b) => a.name.localeCompare(b.name))
    for (const p of presets) picker.add(new Option(p.name, p.id))
    picker.value = id ? String(id) : ''
    sync()
  }

  populate(presets.find(matches)?.id)
  picker.disabled = save.disabled = false
  picker.onchange = () => {
    const current = selected()
    if (current) {
      for (const key of Object.keys(settings())) $('#' + key).value = current[key]
    }
    update()
  }

  let editing
  function open(preset) {
    editing = preset
    name.value = preset?.name || ''
    $('#preset-title').textContent = preset ? 'Update voice preset' : 'Save voice preset'
    submit.textContent = preset ? 'Update preset' : 'Save preset'
    const { speed, pitch, format } = settings()
    const voice = $('#voice').selectedOptions[0].textContent
    $('#preset-summary').textContent = [voice, speed + '×', pitch + ' semitones', format.toUpperCase()].join(' · ')
    error.textContent = ''
    dialog.showModal()
  }
  save.onclick = () => open()
  edit.onclick = () => open(selected())
  form.querySelector('[type=button]').onclick = () => dialog.close()
  form.onsubmit = async event => {
    event.preventDefault()
    if (!name.value.trim()) {
      error.textContent = 'Enter a preset name.'
      return
    }
    submit.disabled = true
    try {
      const data = {name: name.value.trim(), ...settings()}
      const saved = editing ? await api('presets/' + editing.id, data, 'PUT') : await api('presets', data)
      presets = presets.filter(p => p.id !== saved.id)
      presets.push(saved)
      populate(saved.id)
      dialog.close()
      status.textContent = 'Preset saved'
    } catch (failure) {
      error.textContent = failure.message
    } finally {
      submit.disabled = false
    }
  }
  remove.onclick = async () => {
    const preset = selected()
    if (!confirm('Delete preset “' + preset.name + '”? Existing recordings will stay unchanged.')) return
    await api('presets/' + preset.id, undefined, 'DELETE')
    presets = presets.filter(p => p.id !== preset.id)
    populate()
  }
  return sync
}
