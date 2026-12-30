import { useEffect, useRef, useState } from 'react'
import { ModalDialog } from '../common/ModalDialog.jsx'

export function ProjectFormDialog({ open, editingProject, onSave, onClose }) {
  const inputRef = useRef(null)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setName(editingProject?.name || '')
      setError('')
      setSaving(false)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open, editingProject])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await onSave(name.trim(), editingProject)
      onClose()
    } catch (failure) {
      setError(failure.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalDialog open={open} ariaLabelledBy="new-title" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <h2 id="new-title">{editingProject ? 'Rename project' : 'New project'}</h2>
        <label htmlFor="name">Project name</label>
        <input
          ref={inputRef}
          id="name"
          required
          maxLength={45}
          placeholder="e.g. Season two"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <p role="alert">{error}</p>
        <footer>
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" type="submit" disabled={saving}>
            Save project
          </button>
        </footer>
      </form>
    </ModalDialog>
  )
}
