import { $, api, params, report } from './api.js'

export async function showProjects(current, icon) {
  const projects = await api('projects')
  const picker = $('#project')
  if (picker) {
    const history = current === 'history'
    const empty = new Option(history ? 'All projects' : 'Choose a project', '')
    empty.disabled = !history
    picker.add(empty)
    for (const project of projects) picker.add(new Option(project.name, project.id))
    picker.value = params.get('project') || ''
    if (history) return
  } else {
    $('.hero').insertAdjacentHTML('beforeend',
      `<button class="primary new-project">${icon('plus')}New project</button>`)
    const grid = $('.project-grid')
    if (!projects.length) report('Create your first project to organize your recordings.')
    for (const {id, name, count} of projects) {
      const card = document.createElement('section')
      card.innerHTML = `<h2>${icon('folder')}<span></span></h2>
        <p>${count} generation${count === 1 ? '' : 's'}</p>
        <button class="download-project" ${count ? '' : 'disabled title="Save a recording first"'}>${icon('download')}<span>Download ZIP</span></button>
        <div class="manage"><button>Rename</button><button class="remove-project">${icon('trash-2')}Delete project</button></div>
        <footer><a href="./history.html?project=${id}">View history</a>
        <a href="./index.html?project=${id}">Studio ${icon('arrow-right')}</a></footer>`
      card.querySelector('span').textContent = name
      const download = card.querySelector('.download-project')
      const label = download.querySelector('span')
      download.onclick = async () => {
        download.disabled = true
        label.textContent = 'Preparing ZIP…'
        report('')
        try {
          const { downloadProject } = await import('./download.js')
          await downloadProject({id, name}, (current, total) => {
            label.textContent = `Preparing ${current} of ${total}…`
          })
        } catch (error) {
          report(error.message)
        } finally {
          download.disabled = false
          label.textContent = 'Download ZIP'
        }
      }
      card.querySelector('.manage button').onclick = () => open(id, name)
      card.querySelector('.remove-project').onclick = () => confirmDelete({id, name, count}, projects)
      grid.append(card)
    }
  }

  const dialog = document.createElement('dialog')
  dialog.setAttribute('aria-labelledby','new-title')
  dialog.innerHTML = `<form>
    <h2 id="new-title"></h2><label for="name">Project name</label>
    <input id="name" required maxlength="45" placeholder="e.g. Season two" autofocus>
    <p role="alert"></p>
    <footer><button type="button">Cancel</button><button class="primary">Save project</button></footer>
  </form>`
  document.body.append(dialog)
  let editing
  function open(id, name = '') {
    editing = id
    $('#new-title').textContent = id ? 'Rename project' : 'New project'
    $('#name').value = name
    dialog.querySelector('p').textContent = ''
    dialog.showModal()
  }
  $('.new-project').onclick = () => open()
  dialog.querySelector('button').onclick = () => dialog.close()
  dialog.querySelector('form').onsubmit = async event => {
    event.preventDefault()
    try {
      const data = await api(editing ? 'projects/' + editing : 'projects',
        {name: $('#name').value.trim()}, editing ? 'PATCH' : 'POST')
      if (!picker) return location.reload()
      picker.add(new Option(data.name, data.id))
      picker.value = data.id
      picker.dispatchEvent(new Event('change'))
      dialog.close()
    } catch (error) {
      dialog.querySelector('p').textContent = error.message
    }
  }
}

function confirmDelete({id, name, count}, projects) {
  const dialog = $('#delete-project')
  const form = dialog.querySelector('form')
  const submit = form.querySelector('[type=submit]')
  const cancel = form.querySelector('[type=button]')
  const error = form.querySelector('[role=alert]')
  const destination = $('#destination')
  $('#project-summary').textContent = '“' + name + '” has ' + count + ' generation' + (count === 1 ? '.' : 's.')
  $('#recording-choice').hidden = !count
  destination.required = Boolean(count)
  destination.replaceChildren(new Option('Choose an action', ''))
  for (const project of projects) {
    if (project.id !== id) destination.add(new Option('Move to ' + project.name, project.id))
  }
  destination.add(new Option('Permanently delete recordings', 'delete'))
  error.textContent = ''
  cancel.onclick = () => dialog.close()
  dialog.oncancel = event => { if (cancel.disabled) event.preventDefault() }
  destination.onchange = () => {
    const purge = destination.value === 'delete'
    submit.disabled = Boolean(count && !destination.value)
    submit.textContent = purge ? 'Delete project and audio' : 'Delete project'
    $('#delete-warning').textContent = purge
      ? 'All history and audio in this project will be permanently deleted. This cannot be undone.'
      : ''
  }
  destination.onchange()
  form.onsubmit = async event => {
    event.preventDefault()
    const query = new URLSearchParams()
    if (count) {
      if (destination.value === 'delete') query.set('delete_count', count)
      else query.set('move_to', destination.value)
    }
    submit.disabled = cancel.disabled = destination.disabled = true
    try {
      await api('projects/' + id + (count ? '?' + query : ''), undefined, 'DELETE')
      location.reload()
    } catch (failure) {
      error.textContent = failure.message
      submit.disabled = cancel.disabled = destination.disabled = false
    }
  }
  dialog.showModal()
}
