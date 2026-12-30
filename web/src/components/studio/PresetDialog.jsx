import { useEffect, useRef, useState } from 'react'
import { ModalDialog } from '../common/ModalDialog.jsx'

export function PresetDialog({ open, editingPreset, voiceLabel, voiceSettings, onSave, onClose }) {
  const inputRef = useRef(null)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setName(editingPreset?.name || '')
      setError('')
      setSaving(false)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open, editingPreset])

  const summary = [
    voiceLabel,
    voiceSettings.speed + '×',
    voiceSettings.pitch + ' semitones',
    voiceSettings.format.toUpperCase(),
  ].join(' · ')

  const handleSubmit = async (event) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Enter a preset name.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSave(trimmed, editingPreset)
      onClose()
    } catch (failure) {
      setError(failure.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalDialog
      open={open}
      id="preset-dialog"
      ariaLabelledBy="preset-title"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <h2 id="preset-title">
          {editingPreset ? 'Update voice preset' : 'Save voice preset'}
        </h2>
        <label htmlFor="preset-name">Preset name</label>
        <input
          ref={inputRef}
          id="preset-name"
          required
          maxLength={45}
          placeholder="e.g. Podcast narrator"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <p id="preset-summary">{summary}</p>
        <p role="alert">{error}</p>
        <footer>
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" type="submit" disabled={saving}>
            {editingPreset ? 'Update preset' : 'Save preset'}
          </button>
        </footer>
      </form>
    </ModalDialog>
  )
}
