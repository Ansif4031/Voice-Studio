import { useRef } from 'react'
import { AudioLines, FileText, FileUp, Folder, Plus, Trash2 } from 'lucide-react'
import { InsertTagControls } from './InsertTagControls.jsx'
import {
  MAX_SCRIPT_LENGTH,
  computeInsertedTag,
  estimateScriptStats,
} from '../../utils/scriptUtils.js'

export function ScriptEditor({
  script,
  speed,
  projectId,
  projects,
  generating,
  projectSelectRef,
  onScriptChange,
  onProjectChange,
  onNewProject,
  onUploadFile,
  onGenerate,
  onReport,
}) {
  const textareaRef = useRef(null)
  const fileInputRef = useRef(null)

  const stats = estimateScriptStats(script, speed)

  const handleInsertTag = (tag, isEmotion) => {
    const textarea = textareaRef.current
    if (!textarea || !tag) return

    const result = computeInsertedTag({
      value: script,
      selectionStart: textarea.selectionStart,
      selectionEnd: textarea.selectionEnd,
      tag,
      isEmotion,
      maxLength: MAX_SCRIPT_LENGTH,
    })

    if (result.error) {
      onReport(result.error)
      return
    }

    onReport('')
    onScriptChange(result.nextValue)
    requestAnimationFrame(() => {
      if (!textareaRef.current) return
      textareaRef.current.focus()
      textareaRef.current.setSelectionRange(result.cursorStart, result.cursorEnd)
    })
  }

  const handleClear = () => {
    onScriptChange('')
    textareaRef.current?.focus()
  }

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    await onUploadFile(file)
  }

  const handleGenerateClick = () => {
    if (projectSelectRef.current && !projectSelectRef.current.reportValidity()) {
      return
    }
    if (!script.trim()) {
      textareaRef.current?.focus()
      return
    }
    onGenerate()
  }

  return (
    <section className="editor">
      <div className="bar">
        <h2>
          <FileText aria-hidden="true" />
          <label htmlFor="script">Script</label>
        </h2>
        <div className="actions">
          <button type="button" onClick={() => fileInputRef.current?.click()}>
            <FileUp aria-hidden="true" />
            Upload script
          </button>
          <em />
          <button
            type="button"
            aria-label="Clear text"
            title="Clear text"
            onClick={handleClear}
          >
            <Trash2 aria-hidden="true" />
          </button>
        </div>
      </div>

      <textarea
        ref={textareaRef}
        id="script"
        maxLength={MAX_SCRIPT_LENGTH}
        placeholder="Type your script here… Select words to add an emotion, or place the cursor to insert a pause."
        value={script}
        onChange={(event) => onScriptChange(event.target.value)}
      />

      <div className="stats">
        {stats.length} / 10,000 characters · ~{stats.seconds} sec
      </div>

      <div className="destination">
        <label htmlFor="project">
          <Folder aria-hidden="true" />
          Project
        </label>
        <select
          ref={projectSelectRef}
          id="project"
          required
          value={projectId}
          onChange={(event) => onProjectChange(event.target.value)}
        >
          <option value="" disabled>
            Choose a project
          </option>
          {projects.map((project) => (
            <option key={project.id} value={String(project.id)}>
              {project.name}
            </option>
          ))}
        </select>
        <button type="button" className="new-project" onClick={onNewProject}>
          <Plus aria-hidden="true" />
          New project
        </button>
      </div>

      <footer>
        <InsertTagControls onInsert={handleInsertTag} />
        <button
          type="button"
          className="primary"
          disabled={generating}
          onClick={handleGenerateClick}
        >
          <AudioLines aria-hidden="true" />
          Generate speech
        </button>
      </footer>

      <input
        ref={fileInputRef}
        id="upload"
        type="file"
        accept=".txt"
        hidden
        onChange={handleFileChange}
      />
    </section>
  )
}
