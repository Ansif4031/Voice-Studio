import '@fontsource-variable/inter'
import './style.css'
import {createIcons,AudioLines,Folder,Plus,PanelsTopLeft,UsersRound,History,FileText,FileUp,Search,Trash2,SlidersHorizontal,RotateCcw,ChevronDown,Play,ArrowRight,Download,SquarePen,Check,Globe,Settings2,Clock3,ChevronLeft,ChevronRight,Pause,ArrowDownWideNarrow,ArrowUpNarrowWide,ArrowDownAZ,ArrowDownZA} from 'lucide'

const icon = name => `<i data-lucide="${name}" aria-hidden="true"></i>`
const current = document.querySelector('main').id.replace('-page', '')
const pages = [
  ['studio', 'index', 'panels-top-left', 'Studio'],
  ['projects', 'projects', 'folder', 'Projects'],
  ['voices', 'voices', 'users-round', 'Voices'],
  ['history', 'history', 'history', 'History'],
]
document.querySelector('header').innerHTML = `
<div class="wrap">
  <strong><b class="logo">${icon('audio-lines')}</b>Voice Studio</strong>
  <nav aria-label="Main">${pages.map(([id, file, symbol, label]) =>
    `<a href="./${file}.html" ${current === id ? 'aria-current="page"' : ''}>${icon(symbol)}${label}</a>`).join('')}
  </nav>
  <div class="profile"><small>Local studio</small><b>AS</b></div>
</div>`

import { report } from './api.js'
import { showProjects } from './projects.js'
import { renderList } from './lists.js'
import { studio } from './studio.js'

const icons = {AudioLines,Folder,Plus,PanelsTopLeft,UsersRound,History,FileText,FileUp,Search,Trash2,SlidersHorizontal,RotateCcw,ChevronDown,Play,ArrowRight,Download,SquarePen,Check,Globe,Settings2,Clock3,ChevronLeft,ChevronRight,Pause,ArrowDownWideNarrow,ArrowUpNarrowWide,ArrowDownAZ,ArrowDownZA}
window.addEventListener('unhandledrejection', event => report(event.reason.message))
try {
  if (current !== 'voices') await showProjects(current, icon)
  if (current === 'studio') await studio()
  if (current === 'voices') (await import("./upload.js")).setupUpload()
  if (current === 'voices' || current === 'history') await renderList(current, icon, () => createIcons({icons}))
} catch (error) {
  report(error.message)
}
createIcons({icons})
