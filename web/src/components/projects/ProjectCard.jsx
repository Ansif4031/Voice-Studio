import { Link } from 'react-router-dom'
import { ArrowRight, Download, Folder, Trash2 } from 'lucide-react'

export function ProjectCard({
  project,
  zipStatus,
  onDownloadZip,
  onRename,
  onDelete,
}) {
  const { id, name, count } = project
  const downloading = Boolean(zipStatus)

  return (
    <section>
      <h2>
        <Folder aria-hidden="true" />
        <span>{name}</span>
      </h2>
      <p>
        {count} generation{count === 1 ? '' : 's'}
      </p>
      <button
        type="button"
        className="download-project"
        disabled={!count || downloading}
        title={!count ? 'Save a recording first' : undefined}
        onClick={() => onDownloadZip(project)}
      >
        <Download aria-hidden="true" />
        <span>{zipStatus || 'Download ZIP'}</span>
      </button>
      <div className="manage">
        <button type="button" onClick={() => onRename(project)}>
          Rename
        </button>
        <button
          type="button"
          className="remove-project"
          onClick={() => onDelete(project)}
        >
          <Trash2 aria-hidden="true" />
          Delete project
        </button>
      </div>
      <footer>
        <Link to={`/history?project=${id}`}>View history</Link>
        <Link to={`/?project=${id}`}>
          Studio <ArrowRight aria-hidden="true" />
        </Link>
      </footer>
    </section>
  )
}
