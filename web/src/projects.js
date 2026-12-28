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
    if (history) {
      picker.onchange = () => location.assign('./history.html' + (picker.value ? '?project=' + picker.value : ''))
      return
    }
  } else {
    $('.hero').insertAdjacentHTML('beforeend',
      `<button class="primary new-project">${icon('plus')}New project</button>`)
    const grid = $('.project-grid')
    if (!projects.length) report('Create your first project to organize your recordings.')
    for (const {id, name, count} of projects) {
      const card = document.createElement('section')
      card.innerHTML = `<h2>${icon('folder')}<span></span></h2>
        <p>${count} generation${count === 1 ? '' : 's'}</p>
        <div class="manage"><button>Rename</button><button ${count ? 'disabled title="Only empty projects can be deleted"' : ''}>Delete</button></div>
        <footer><a href="./history.html?project=${id}">View history</a>
        <a href="./index.html?project=${id}">Studio ${icon('arrow-right')}</a></footer>`
      card.querySelector('span').textContent = name
      card.querySelector('button').onclick = () => open(id, name)
      card.querySelector('button:last-child').onclick = async () => {
        if (!confirm('Delete the empty project “' + name + '”?')) return
        await api('projects/' + id, undefined, 'DELETE')
        location.reload()
      }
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
    $('dialog p').textContent = ''
    dialog.showModal()
  }
  $('.new-project').onclick = () => open()
  $('dialog button').onclick = () => dialog.close()
  $('dialog form').onsubmit = async event => {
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
      $('dialog p').textContent = error.message
    }
  }
}
