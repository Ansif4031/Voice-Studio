import { $, api, params } from "./api.js"

export function setupUpload() {
  const dialog = $('#voice-import')
  const form = dialog.querySelector('form')
  const status = form.querySelector('[role=status]')
  const file = form.elements.file
  $('#open-upload').onclick = () => dialog.showModal()
  form.querySelector('[type=button]').onclick = () => dialog.close()
  file.onchange = () => {
    const selected = file.files[0]
    if (!selected) return
    status.textContent = ''
    file.setCustomValidity(selected.size > 12 * 1024 * 1024 ? 'Choose a file up to 12 MB.' : '')
    if (!$('#voice-name').value) $('#voice-name').value = selected.name.replace(/\.[^.]+$/, '').slice(0, 40)
  }
  dialog.oncancel = event => { if (file.disabled) event.preventDefault() }
  form.onsubmit = async event => {
    event.preventDefault()
    const body = new FormData(form)
    for (const field of form.elements) field.disabled = true
    status.textContent = 'Importing your voice locally…'
    try {
      const voice = await api('voices', body)
      const query = new URLSearchParams({source: voice.kind, q: voice.name})
      if (params.has('edit')) query.set('edit', params.get('edit'))
      location.assign('./voices.html?' + query)
    } catch (error) {
      status.textContent = error.message
      for (const field of form.elements) field.disabled = false
    }
  }
}
