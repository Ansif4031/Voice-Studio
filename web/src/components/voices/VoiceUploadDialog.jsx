import { useEffect, useRef, useState } from 'react'
import { ModalDialog } from '../common/ModalDialog.jsx'

export function VoiceUploadDialog({ open, onUpload, onClose }) {
  const formRef = useRef(null)
  const fileRef = useRef(null)
  const [name, setName] = useState('')
  const [gender, setGender] = useState('Female')
  const [permission, setPermission] = useState(false)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) {
      setStatus('')
      setBusy(false)
    }
  }, [open])

  const handleFileChange = (event) => {
    const input = event.target
    const selected = input.files?.[0]
    if (!selected) return
    setStatus('')
    input.setCustomValidity(
      selected.size > 12 * 1024 * 1024 ? 'Choose a file up to 12 MB.' : '',
    )
    if (!name) {
      setName(selected.name.replace(/\.[^.]+$/, '').slice(0, 40))
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const body = new FormData(formRef.current)
    setBusy(true)
    setStatus('Importing your voice locally…')
    try {
      await onUpload(body)
    } catch (error) {
      setStatus(error.message)
      setBusy(false)
    }
  }

  return (
    <ModalDialog
      open={open}
      id="voice-import"
      ariaLabelledBy="import-title"
      preventCancel={busy}
      onClose={onClose}
    >
      <form ref={formRef} onSubmit={handleSubmit}>
        <h2 id="import-title">Upload voice</h2>
        <p>
          Choose a Kokoro pack (.pt or .bin) or a clean 3–30 second recording
          (.wav or .mp3). Maximum 12 MB.
        </p>
        <label htmlFor="voice-file">Voice file</label>
        <input
          ref={fileRef}
          type="file"
          name="file"
          id="voice-file"
          accept=".wav,.mp3,.pt,.bin"
          required
          disabled={busy}
          onChange={handleFileChange}
        />
        <label htmlFor="voice-name">Voice name</label>
        <input
          id="voice-name"
          name="name"
          maxLength={40}
          required
          placeholder="e.g. Narrator"
          disabled={busy}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <label htmlFor="gender">Voice type</label>
        <select
          id="gender"
          name="gender"
          disabled={busy}
          value={gender}
          onChange={(event) => setGender(event.target.value)}
        >
          <option value="Female">Female</option>
          <option value="Male">Male</option>
        </select>
        <p>
          For recordings, this selects the base speaker. OpenVoice approximates
          the recorded voice. Only the voice profile is saved locally.
        </p>
        <label className="consent">
          <input
            type="checkbox"
            name="permission"
            required
            disabled={busy}
            checked={permission}
            onChange={(event) => setPermission(event.target.checked)}
          />
          I own this voice or have permission to use it.
        </label>
        <p role="status">{status}</p>
        <footer>
          <button type="button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="primary" type="submit" disabled={busy}>
            Import voice
          </button>
        </footer>
      </form>
    </ModalDialog>
  )
}
