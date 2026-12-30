import { useEffect, useRef, useState } from 'react'
import { ModalDialog } from '../common/ModalDialog.jsx'

export function DeleteProjectDialog({ project, projects, onDelete, onClose }) {
  const cancelRef = useRef(null)
  const [destination, setDestination] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (project) {
      setDestination('')
      setError('')
      setBusy(false)
      requestAnimationFrame(() => cancelRef.current?.focus())
    }
  }, [project])

  const count = project?.count || 0
  const purge = destination === 'delete'
  const submitDisabled = busy || Boolean(count && !destination)

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!project) return
    setBusy(true)
    setError('')
    try {
      await onDelete(project, destination)
      onClose()
    } catch (failure) {
      setError(failure.message)
      setBusy(false)
    }
  }

  return (
    <ModalDialog
      open={Boolean(project)}
      id="delete-project"
      ariaLabelledBy="delete-heading"
      preventCancel={busy}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <h2 id="delete-heading">Delete project?</h2>
        {project && (
          <p id="project-summary">
            “{project.name}” has {count} generation{count === 1 ? '.' : 's.'}
          </p>
        )}
        <div id="recording-choice" hidden={!count}>
          <label htmlFor="destination">What should happen to the recordings?</label>
          <select
            id="destination"
            required={Boolean(count)}
            disabled={busy}
            value={destination}
            onChange={(event) => setDestination(event.target.value)}
          >
            <option value="">Choose an action</option>
            {projects
              .filter((other) => other.id !== project?.id)
              .map((other) => (
                <option key={other.id} value={String(other.id)}>
                  Move to {other.name}
                </option>
              ))}
            <option value="delete">Permanently delete recordings</option>
          </select>
        </div>
        <p id="delete-warning">
          {purge
            ? 'All history and audio in this project will be permanently deleted. This cannot be undone.'
            : ''}
        </p>
        <p role="alert">{error}</p>
        <footer>
          <button ref={cancelRef} type="button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="primary" type="submit" disabled={submitDisabled}>
            {purge ? 'Delete project and audio' : 'Delete project'}
          </button>
        </footer>
      </form>
    </ModalDialog>
  )
}
