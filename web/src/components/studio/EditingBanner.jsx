import { Link } from 'react-router-dom'
import { RotateCcw } from 'lucide-react'

export function EditingBanner({ recording, undoing, onToggleUndo }) {
  if (!recording) return null

  return (
    <section id="editing">
      <div>
        <strong>Editing · {recording.name || 'Recording ' + recording.id}</strong>
        <small>
          {undoing
            ? 'Previous settings loaded. Generate speech and replace to restore them.'
            : 'Changes are only saved when you replace the recording.'}
        </small>
      </div>
      {recording.version > 0 && (
        <button id="undo-edit" type="button" onClick={onToggleUndo}>
          <RotateCcw aria-hidden="true" />
          {undoing ? 'Use current settings' : 'Undo last edit'}
        </button>
      )}
      <Link to="/history">Exit edit</Link>
    </section>
  )
}
