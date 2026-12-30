import { useCallback, useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { PageHero } from '../components/layout/PageHero.jsx'
import { StatusNote } from '../components/common/StatusNote.jsx'
import { ProjectCard } from '../components/projects/ProjectCard.jsx'
import { ProjectFormDialog } from '../components/projects/ProjectFormDialog.jsx'
import { DeleteProjectDialog } from '../components/projects/DeleteProjectDialog.jsx'
import { api } from '../utils/api.js'
import { downloadProject } from '../utils/download.js'

export default function ProjectsPage() {
  const [projects, setProjects] = useState([])
  const [note, setNote] = useState('')
  const [zipStatuses, setZipStatuses] = useState({})
  const [formDialog, setFormDialog] = useState({ open: false, editing: null })
  const [deleteTarget, setDeleteTarget] = useState(null)

  useEffect(() => {
    document.title = 'Voice Studio · Projects'
  }, [])

  const refreshProjects = useCallback(async () => {
    const list = await api('projects')
    setProjects(list)
    setNote(list.length ? '' : 'Create your first project to organize your recordings.')
  }, [])

  useEffect(() => {
    refreshProjects().catch((error) => setNote(error.message))
  }, [refreshProjects])

  const handleSaveProject = async (name, editingProject) => {
    await api(
      editingProject ? 'projects/' + editingProject.id : 'projects',
      { name },
      editingProject ? 'PATCH' : 'POST',
    )
    await refreshProjects()
  }

  const handleDeleteProject = async (project, destination) => {
    const query = new URLSearchParams()
    if (project.count) {
      if (destination === 'delete') query.set('delete_count', String(project.count))
      else query.set('move_to', destination)
    }
    const suffix = project.count ? '?' + query.toString() : ''
    await api('projects/' + project.id + suffix, undefined, 'DELETE')
    await refreshProjects()
  }

  const handleDownloadZip = async (project) => {
    setZipStatuses((prev) => ({ ...prev, [project.id]: 'Preparing ZIP…' }))
    setNote('')
    try {
      await downloadProject(project, (current, total) => {
        setZipStatuses((prev) => ({
          ...prev,
          [project.id]: `Preparing ${current} of ${total}…`,
        }))
      })
    } catch (error) {
      setNote(error.message)
    } finally {
      setZipStatuses((prev) => {
        const next = { ...prev }
        delete next[project.id]
        return next
      })
    }
  }

  return (
    <main className="wrap" id="projects-page">
      <PageHero
        title="Projects"
        subtitle="Organize your scripts and recordings by project."
      >
        <button
          type="button"
          className="primary new-project"
          onClick={() => setFormDialog({ open: true, editing: null })}
        >
          <Plus aria-hidden="true" />
          New project
        </button>
      </PageHero>

      <div className="project-grid">
        {projects.map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            zipStatus={zipStatuses[project.id]}
            onDownloadZip={handleDownloadZip}
            onRename={(target) => setFormDialog({ open: true, editing: target })}
            onDelete={(target) => setDeleteTarget(target)}
          />
        ))}
      </div>

      <StatusNote message={note} />

      <ProjectFormDialog
        open={formDialog.open}
        editingProject={formDialog.editing}
        onSave={handleSaveProject}
        onClose={() => setFormDialog({ open: false, editing: null })}
      />

      <DeleteProjectDialog
        project={deleteTarget}
        projects={projects}
        onDelete={handleDeleteProject}
        onClose={() => setDeleteTarget(null)}
      />
    </main>
  )
}
