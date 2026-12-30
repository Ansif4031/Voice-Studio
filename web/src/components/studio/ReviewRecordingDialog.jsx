import { useEffect, useRef, useState } from 'react'
import { ModalDialog } from '../common/ModalDialog.jsx'

export function ReviewRecordingDialog({ job, editing, onDiscard, onSave }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const audioRef = useRef(null)
  const nameInputRef = useRef(null)

  useEffect(() => {
    if (job) {
      setName(editing?.name || '')
      setError('')
      setBusy(false)
    }
  }, [job, editing])

  if (!job) return null

  const audioUrl = `/api/drafts/${job.id}/audio`

  const handleSave = async (event) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Enter a recording name.')
      nameInputRef.current?.focus()
      return
    }
    audioRef.current?.pause()
    setBusy(true)
    setError('')
    try {
      await onSave(trimmed)
    } catch (failure) {
      setError(failure.message)
      setBusy(false)
    }
  }

  const handleDiscard = async () => {
    audioRef.current?.pause()
    setBusy(true)
    setError('')
    try {
      await onDiscard()
    } catch (failure) {
      setError(failure.message)
      setBusy(false)
    }
  }

  return (
    <ModalDialog
      open={Boolean(job)}
      className="recording-preview"
      ariaLabelledBy="preview-title"
      preventCancel
    >
      <form onSubmit={handleSave}>
        <h2 id="preview-title">
          {editing ? 'Preview changes' : 'Preview recording'}
        </h2>
        <p>
          {editing
            ? 'Saving replaces the current audio. Undo keeps the previous script and settings only.'
            : 'Listen before saving. This preview expires in 30 minutes.'}
        </p>
        <audio ref={audioRef} controls preload="auto" src={audioUrl} />
        <a href={audioUrl} download={`preview.${job.format}`}>
          Download {job.format.toUpperCase()}
        </a>
        <label htmlFor="recording-name">Recording name</label>
        <input
          ref={nameInputRef}
          id="recording-name"
          required
          maxLength={100}
          placeholder="e.g. Episode 1 intro"
          autoComplete="off"
          disabled={busy}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <p role="alert">{error}</p>
        <footer>
          <button type="button" disabled={busy} onClick={handleDiscard}>
            Discard
          </button>
          <button type="submit" className="primary" disabled={busy}>
            {editing ? 'Replace recording' : 'Save recording'}
          </button>
        </footer>
      </form>
    </ModalDialog>
  )
}
