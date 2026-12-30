import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PageHero } from '../components/layout/PageHero.jsx'
import { StatusNote } from '../components/common/StatusNote.jsx'
import { HeroWave } from '../components/studio/HeroWave.jsx'
import { EditingBanner } from '../components/studio/EditingBanner.jsx'
import { ScriptEditor } from '../components/studio/ScriptEditor.jsx'
import { VoiceSettings } from '../components/studio/VoiceSettings.jsx'
import { PresetDialog } from '../components/studio/PresetDialog.jsx'
import { GeneratingModal } from '../components/studio/GeneratingModal.jsx'
import { ReviewRecordingDialog } from '../components/studio/ReviewRecordingDialog.jsx'
import { GeneratedOutput } from '../components/studio/GeneratedOutput.jsx'
import { ProjectFormDialog } from '../components/projects/ProjectFormDialog.jsx'
import { useVoicePreview } from '../hooks/useVoicePreview.js'
import { api } from '../utils/api.js'
import {
  readStoredDraft,
  removeStoredDraft,
  writeStoredDraft,
} from '../utils/storage.js'

const matchesPreset = (preset, settings) =>
  preset.voice === settings.voice &&
  Number(preset.speed) === Number(settings.speed) &&
  Number(preset.pitch) === Number(settings.pitch) &&
  preset.format === settings.format

const sortPresets = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name))

export default function StudioPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const searchKey = searchParams.toString()
  const skipNextLoadRef = useRef(false)

  const [note, setNote] = useState('')
  const [ready, setReady] = useState(false)
  const [voices, setVoices] = useState([])
  const [projects, setProjects] = useState([])
  const [presets, setPresets] = useState([])

  const [recording, setRecording] = useState(null)
  const [storageKey, setStorageKey] = useState('studio.draft')
  const [undoing, setUndoing] = useState(false)
  const [proposedName, setProposedName] = useState('')

  const [script, setScript] = useState('')
  const [voice, setVoice] = useState('af_heart')
  const [speed, setSpeed] = useState(1)
  const [pitch, setPitch] = useState(0)
  const [format, setFormat] = useState('wav')
  const [projectId, setProjectId] = useState('')

  const [selectedPresetId, setSelectedPresetId] = useState('')
  const [presetSavedNotice, setPresetSavedNotice] = useState(false)
  const [presetDialog, setPresetDialog] = useState({ open: false, editing: null })
  const [projectDialogOpen, setProjectDialogOpen] = useState(false)

  const [generating, setGenerating] = useState(false)
  const [generationStatus, setGenerationStatus] = useState('Preparing speech…')
  const [reviewJob, setReviewJob] = useState(null)
  const [output, setOutput] = useState(null)
  const [outputError, setOutputError] = useState('')

  const projectSelectRef = useRef(null)
  const { activeKey, previewState, togglePreview } = useVoicePreview(setNote)

  useEffect(() => {
    document.title = 'Voice Studio · Text to speech'
  }, [])

  useEffect(() => {
    const handleRejection = (event) => setNote(event.reason?.message || String(event.reason))
    window.addEventListener('unhandledrejection', handleRejection)
    return () => window.removeEventListener('unhandledrejection', handleRejection)
  }, [])

  const currentVoiceSettings = useMemo(
    () => ({
      voice,
      speed: Number(speed),
      pitch: Number(pitch),
      format,
    }),
    [voice, speed, pitch, format],
  )

  const selectedPreset = useMemo(
    () => presets.find((p) => String(p.id) === selectedPresetId) || null,
    [presets, selectedPresetId],
  )

  const presetStatus = useMemo(() => {
    if (presetSavedNotice) return 'Preset saved'
    if (selectedPreset && !matchesPreset(selectedPreset, currentVoiceSettings)) {
      return 'Modified · Update to save changes'
    }
    return ''
  }, [presetSavedNotice, selectedPreset, currentVoiceSettings])

  const applyFormValues = useCallback((values, voiceList, rec) => {
    setScript(values.text || '')
    const targetVoice = values.voice || 'af_heart'
    if (voiceList.some((v) => v.id === targetVoice)) {
      setVoice(targetVoice)
    } else if (voiceList.length > 0) {
      setVoice(voiceList[0].id)
    }
    setSpeed(Number(values.speed) || 1)
    setPitch(Number(values.pitch) || 0)
    setFormat(values.format || 'wav')
    const nextProject = values.project_id
      ? String(values.project_id)
      : rec?.project_id
        ? String(rec.project_id)
        : ''
    setProjectId(nextProject)
  }, [])

  useEffect(() => {
    if (skipNextLoadRef.current) {
      skipNextLoadRef.current = false
      return undefined
    }

    let cancelled = false
    setReady(false)
    setPresetSavedNotice(false)
    setOutput(null)
    setOutputError('')

    async function load() {
      const initialParams = new URLSearchParams(searchKey)
      const editParam = initialParams.get('edit')

      const [projectList, voiceList] = await Promise.all([
        api('projects'),
        api('voices'),
      ])
      if (cancelled) return

      setProjects(projectList)
      setVoices(voiceList)

      const rec = editParam
        ? await api('generations/' + encodeURIComponent(editParam))
        : null
      if (cancelled) return

      const key = editParam ? 'studio.edit.' + rec.id : 'studio.draft'
      setRecording(rec)
      setStorageKey(key)

      const cached = readStoredDraft(editParam ? rec.id : '')
      const returning = Boolean(
        rec && initialParams.has('voice') && cached.version === rec.version,
      )
      const data = returning ? cached : rec || cached

      let nextUndoing = Boolean(returning && cached.undoing)
      let nextProposedName = returning ? cached.name : rec?.name
      let loadedValues = data

      if (editParam && rec.version && initialParams.has('undo')) {
        const previous = await api('generations/' + rec.id + '/previous')
        if (cancelled) return
        nextUndoing = true
        nextProposedName = previous.name || rec.name
        loadedValues = previous
      }

      setUndoing(nextUndoing)
      setProposedName(nextProposedName || '')

      let initialVoice = loadedValues.voice || 'af_heart'
      if (!voiceList.some((v) => v.id === initialVoice) && voiceList.length > 0) {
        initialVoice = voiceList[0].id
      }
      if (
        initialParams.has('voice') &&
        voiceList.some((v) => v.id === initialParams.get('voice'))
      ) {
        initialVoice = initialParams.get('voice')
      }

      const initialSpeed = Number(loadedValues.speed) || 1
      const initialPitch = Number(loadedValues.pitch) || 0
      const initialFormat = loadedValues.format || 'wav'
      let initialProject = loadedValues.project_id
        ? String(loadedValues.project_id)
        : rec?.project_id
          ? String(rec.project_id)
          : ''
      if (!editParam && initialParams.has('project')) {
        initialProject = initialParams.get('project') || ''
      }

      setScript(loadedValues.text || '')
      setVoice(initialVoice)
      setSpeed(initialSpeed)
      setPitch(initialPitch)
      setFormat(initialFormat)
      setProjectId(projectList.some((p) => String(p.id) === initialProject) ? initialProject : '')

      const presetList = sortPresets(await api('presets'))
      if (cancelled) return
      setPresets(presetList)

      if (!(editParam && rec.version && initialParams.has('undo'))) {
        const matched = presetList.find((p) =>
          matchesPreset(p, {
            voice: initialVoice,
            speed: initialSpeed,
            pitch: initialPitch,
            format: initialFormat,
          }),
        )
        setSelectedPresetId(matched ? String(matched.id) : '')
      } else {
        setSelectedPresetId('')
      }

      setReady(true)

      // Changing the URL cleans up this effect. Finish loading the edit first.
      if (editParam && (initialParams.has('voice') || initialParams.has('undo'))) {
        skipNextLoadRef.current = true
        setSearchParams({ edit: String(rec.id) }, { replace: true })
      }
    }

    load().catch((error) => {
      if (!cancelled) setNote(error.message)
    })

    return () => {
      cancelled = true
    }
  }, [searchKey, setSearchParams])

  // Persist draft in sessionStorage after initial load
  useEffect(() => {
    if (!ready) return
    const draft = {
      ...currentVoiceSettings,
      text: script,
      project_id: Number(projectId),
    }
    if (recording) {
      Object.assign(draft, {
        version: recording.version,
        name: proposedName,
        undoing,
      })
    }
    writeStoredDraft(storageKey, draft)
  }, [ready, storageKey, recording, currentVoiceSettings, script, projectId, proposedName, undoing])

  const handleToggleUndo = async () => {
    if (!recording || !recording.version) return
    const values = undoing
      ? recording
      : await api('generations/' + recording.id + '/previous')
    setUndoing((prev) => !prev)
    setProposedName(values.name || recording.name || '')
    applyFormValues(values, voices, recording)
    setSelectedPresetId('')
    setPresetSavedNotice(false)
  }

  const handleSelectPreset = (id) => {
    setSelectedPresetId(id)
    setPresetSavedNotice(false)
    const preset = presets.find((p) => String(p.id) === id)
    if (!preset) return
    setVoice(preset.voice)
    setSpeed(Number(preset.speed))
    setPitch(Number(preset.pitch))
    setFormat(preset.format)
  }

  const handleResetSettings = () => {
    setSelectedPresetId('')
    setPresetSavedNotice(false)
    setVoice('af_heart')
    setPitch(0)
    setSpeed(1)
    setFormat('wav')
  }

  const handleSavePreset = async (name, editingPreset) => {
    const payload = { name, ...currentVoiceSettings }
    const saved = editingPreset
      ? await api('presets/' + editingPreset.id, payload, 'PUT')
      : await api('presets', payload)
    setPresets((prev) => sortPresets([...prev.filter((p) => p.id !== saved.id), saved]))
    setSelectedPresetId(String(saved.id))
    setPresetSavedNotice(true)
  }

  const handleDeletePreset = async () => {
    if (!selectedPreset) return
    if (
      !window.confirm(
        `Delete preset “${selectedPreset.name}”? Existing recordings will stay unchanged.`,
      )
    ) {
      return
    }
    await api('presets/' + selectedPreset.id, undefined, 'DELETE')
    setPresets((prev) => prev.filter((p) => p.id !== selectedPreset.id))
    setSelectedPresetId('')
    setPresetSavedNotice(false)
  }

  const handleCreateProject = async (name) => {
    const created = await api('projects', { name }, 'POST')
    setProjects((prev) => [...prev, created])
    setProjectId(String(created.id))
  }

  const handleUploadScript = async (file) => {
    const body = new FormData()
    body.append('file', file)
    const result = await api('upload', body)
    setScript(result.text)
    setNote('Script imported.')
  }

  const handleGenerate = async () => {
    setGenerating(true)
    setGenerationStatus('Preparing speech…')
    setOutput(null)
    setOutputError('')
    setNote('')

    try {
      const payload = {
        ...currentVoiceSettings,
        text: script,
        project_id: Number(projectId),
      }
      const { id } = await api('generate', payload)

      let job
      while (true) {
        job = await api('drafts/' + id)
        if (job.status === 'ready') break
        if (job.status === 'failed') {
          throw new Error(job.error || 'Generation failed. Please try again.')
        }
        const nextStatus =
          job.status === 'queued' ? 'Waiting in queue…' : 'Generating speech…'
        setGenerationStatus((prev) => (prev !== nextStatus ? nextStatus : prev))
        await new Promise((resolve) => setTimeout(resolve, 1000))
      }

      setGenerating(false)
      setReviewJob(job)
    } catch (error) {
      setGenerating(false)
      setOutputError(error.message)
    }
  }

  const handleDiscardDraft = async () => {
    if (!reviewJob) return
    try {
      await api('drafts/' + reviewJob.id, undefined, 'DELETE')
    } catch {
      setNote('Preview unavailable. Temporary files expire automatically.')
    } finally {
      setReviewJob(null)
    }
  }

  const handleSaveDraft = async (name) => {
    if (!reviewJob) return
    let saved
    if (recording) {
      saved = await api(
        `generations/${recording.id}/replace/${reviewJob.id}`,
        { name, version: recording.version },
        'PUT',
      )
      setReviewJob(null)
      removeStoredDraft(storageKey)
      navigate('/history?project=' + saved.project_id, { replace: true })
      return
    }
    saved = await api(`drafts/${reviewJob.id}/save`, { name })
    setReviewJob(null)
    setOutput({
      id: saved.id,
      name: saved.name,
      format: reviewJob.format,
      project_id: saved.project_id,
    })
  }

  const selectedVoiceOption = voices.find((v) => v.id === voice)
  const voiceLabel = selectedVoiceOption
    ? `${selectedVoiceOption.name} · ${selectedVoiceOption.gender}`
    : ''
  const browseVoicesTo = recording ? `/voices?edit=${recording.id}` : '/voices'

  return (
    <main className="wrap" id="studio">
      <PageHero
        title="Text to speech"
        subtitle="Turn your script into natural-sounding speech."
      >
        <HeroWave />
      </PageHero>

      <EditingBanner
        recording={recording}
        undoing={undoing}
        onToggleUndo={handleToggleUndo}
      />

      <div className="grid">
        <ScriptEditor
          script={script}
          speed={speed}
          projectId={projectId}
          projects={projects}
          generating={generating || !ready}
          projectSelectRef={projectSelectRef}
          onScriptChange={setScript}
          onProjectChange={setProjectId}
          onNewProject={() => setProjectDialogOpen(true)}
          onUploadFile={handleUploadScript}
          onGenerate={handleGenerate}
          onReport={setNote}
        />

        <VoiceSettings
          voices={voices}
          voice={voice}
          speed={speed}
          pitch={pitch}
          format={format}
          browseVoicesTo={browseVoicesTo}
          previewState={previewState}
          isPreviewActive={activeKey === 'studio-preview'}
          presets={presets}
          selectedPresetId={selectedPresetId}
          presetsReady={ready}
          presetStatus={presetStatus}
          onSelectPreset={handleSelectPreset}
          onSavePreset={() => setPresetDialog({ open: true, editing: null })}
          onEditPreset={() =>
            selectedPreset &&
            setPresetDialog({ open: true, editing: selectedPreset })
          }
          onDeletePreset={handleDeletePreset}
          onVoiceChange={(value) => {
            setVoice(value)
            setPresetSavedNotice(false)
          }}
          onSpeedChange={(value) => {
            setSpeed(value)
            setPresetSavedNotice(false)
          }}
          onPitchChange={(value) => {
            setPitch(value)
            setPresetSavedNotice(false)
          }}
          onFormatChange={(value) => {
            setFormat(value)
            setPresetSavedNotice(false)
          }}
          onPreviewVoice={() => togglePreview(voice, 'studio-preview')}
          onResetSettings={handleResetSettings}
        />
      </div>

      <GeneratedOutput output={output} error={outputError} />

      <StatusNote message={note} />

      <PresetDialog
        open={presetDialog.open}
        editingPreset={presetDialog.editing}
        voiceLabel={voiceLabel}
        voiceSettings={currentVoiceSettings}
        onSave={handleSavePreset}
        onClose={() => setPresetDialog({ open: false, editing: null })}
      />

      <ProjectFormDialog
        open={projectDialogOpen}
        editingProject={null}
        onSave={handleCreateProject}
        onClose={() => setProjectDialogOpen(false)}
      />

      <GeneratingModal open={generating} statusMessage={generationStatus} />

      <ReviewRecordingDialog
        job={reviewJob}
        editing={recording ? { ...recording, name: proposedName } : null}
        onDiscard={handleDiscardDraft}
        onSave={handleSaveDraft}
      />
    </main>
  )
}
