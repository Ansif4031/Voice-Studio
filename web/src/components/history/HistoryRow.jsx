import { Link } from 'react-router-dom'
import { Download, Folder, RotateCcw, SquarePen, Trash2 } from 'lucide-react'
import { VoiceOrb } from '../common/VoiceOrb.jsx'

export function HistoryRow({ item, voice, query, onDelete, onProjectClick }) {
  const ready = item.status === 'ready'
  const working = item.status === 'queued' || item.status === 'running'
  const timestamp = new Date(item.created.replace(' ', 'T') + 'Z').toLocaleString()

  const projectQuery = new URLSearchParams(query)
  projectQuery.set('project', String(item.project_id))
  const projectTo = '/history?' + projectQuery.toString()

  const handleProjectTagClick = (event) => {
    if (!onProjectClick) return
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onProjectClick(String(item.project_id))
  }

  return (
    <div className="row">
      <div className="name">
        <span>{item.name}</span>
        <small>
          {timestamp}
          {item.version ? ' · Edited' : ''}
        </small>
        <Link className="tag" to={projectTo} onClick={handleProjectTagClick}>
          <Folder aria-hidden="true" />
          <span>{item.project}</span>
        </Link>
      </div>

      <div className="person">
        <VoiceOrb voice={voice} />
        <div>
          <span>{voice?.name || item.voice}</span>
          <small>
            {item.speed}× · {item.format.toUpperCase()}
          </small>
        </div>
      </div>

      {ready ? (
        <audio controls preload="metadata" src={`/api/audio/${item.id}`} />
      ) : (
        <div className="progress">{item.error || item.status + '…'}</div>
      )}

      <div className="actions">
        <Link
          to={`/?edit=${item.id}`}
          title="Edit script and settings"
          aria-label="Edit"
        >
          <SquarePen aria-hidden="true" />
        </Link>
        {Boolean(item.version) && (
          <Link
            to={`/?edit=${item.id}&undo=1`}
            title="Undo last edit · load previous settings"
            aria-label="Undo last edit"
          >
            <RotateCcw aria-hidden="true" />
          </Link>
        )}
        {ready && (
          <a
            href={`/api/audio/${item.id}`}
            download={`${item.name}.${item.format}`}
            title="Download"
            aria-label="Download"
          >
            <Download aria-hidden="true" />
          </a>
        )}
        <button
          type="button"
          className="remove"
          title="Delete recording"
          aria-label="Delete recording"
          disabled={working}
          onClick={() => onDelete(item)}
        >
          <Trash2 aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
