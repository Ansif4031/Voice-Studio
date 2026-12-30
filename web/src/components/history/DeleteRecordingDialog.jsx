import { useEffect, useRef, useState } from 'react'
import { ModalDialog } from '../common/ModalDialog.jsx'

export function DeleteRecordingDialog({ recording, onConfirm, onClose }) {
  const cancelRef = useRef(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (recording) {
      setError('')
      setBusy(false)
      requestAnimationFrame(() => cancelRef.current?.focus())
    }
  }, [recording])

  const handleConfirm = async () => {
    if (!recording) return
    setBusy(true)
    setError('')
    try {
      await onConfirm(recording)
    } catch (failure) {
      setError(failure.message)
      setBusy(false)
    }
  }

  return (
    <ModalDialog
      open={Boolean(recording)}
      id="delete-recording"
      ariaLabelledBy="delete-title"
      ariaDescribedBy="delete-detail"
      preventCancel={busy}
      onClose={onClose}
    >
      <h2 id="delete-title">Delete recording?</h2>
      <blockquote>{recording?.name}</blockquote>
      <p id="delete-detail">
        This permanently removes the history entry and its audio file.
      </p>
      <p role="alert">{error}</p>
      <footer>
        <button ref={cancelRef} type="button" disabled={busy} onClick={onClose}>
          Cancel
        </button>
        <button
          className="primary"
          type="button"
          disabled={busy}
          onClick={handleConfirm}
        >
          Delete recording
        </button>
      </footer>
    </ModalDialog>
  )
}
