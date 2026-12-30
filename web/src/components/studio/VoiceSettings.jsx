import { Link } from 'react-router-dom'
import { ArrowRight, Globe, Play, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { VoicePresets } from './VoicePresets.jsx'
import { sliderBackground } from '../../utils/scriptUtils.js'

export function VoiceSettings({
  voices,
  voice,
  speed,
  pitch,
  format,
  browseVoicesTo,
  previewState,
  isPreviewActive,
  presets,
  selectedPresetId,
  presetsReady,
  presetStatus,
  onSelectPreset,
  onSavePreset,
  onEditPreset,
  onDeletePreset,
  onVoiceChange,
  onSpeedChange,
  onPitchChange,
  onFormatChange,
  onPreviewVoice,
  onResetSettings,
}) {
  const previewTitle = isPreviewActive ? 'Stop preview' : 'Preview'
  const previewContent =
    isPreviewActive && previewState === 'loading' ? (
      '…'
    ) : isPreviewActive && previewState === 'playing' ? (
      'Ⅱ'
    ) : (
      <>
        <Play aria-hidden="true" />
        Preview
      </>
    )

  return (
    <section className="settings">
      <div className="bar">
        <h2>
          <SlidersHorizontal aria-hidden="true" />
          Voice settings
        </h2>
        <button
          type="button"
          aria-label="Reset settings"
          title="Reset settings"
          onClick={onResetSettings}
        >
          <RotateCcw aria-hidden="true" />
        </button>
      </div>

      <div className="fields">
        <VoicePresets
          presets={presets}
          selectedPresetId={selectedPresetId}
          disabled={!presetsReady}
          statusText={presetStatus}
          onSelectPreset={onSelectPreset}
          onSaveNew={onSavePreset}
          onEditSelected={onEditPreset}
          onDeleteSelected={onDeletePreset}
        />

        <label>
          Voice{' '}
          <Link to={browseVoicesTo}>
            Browse voices <ArrowRight aria-hidden="true" />
          </Link>
        </label>
        <div className="voice-choice">
          <select
            id="voice"
            aria-label="Voice"
            value={voice}
            onChange={(event) => onVoiceChange(event.target.value)}
          >
            {voices.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.gender}
              </option>
            ))}
          </select>
          <button
            id="preview"
            type="button"
            aria-label="Preview voice"
            title={previewTitle}
            onClick={onPreviewVoice}
          >
            {previewContent}
          </button>
        </div>

        <label>Language</label>
        <div className="select">
          <Globe aria-hidden="true" />
          American English
        </div>

        <label htmlFor="speed">
          Speed <mark>{Number(speed).toFixed(1)}×</mark>
        </label>
        <input
          id="speed"
          type="range"
          min="0.5"
          max="1.5"
          step=".1"
          value={speed}
          style={{ background: sliderBackground(speed, 0.5, 1.5) }}
          onChange={(event) => onSpeedChange(Number(event.target.value))}
        />

        <label htmlFor="pitch">
          Pitch <mark>{pitch} semitones</mark>
        </label>
        <input
          id="pitch"
          type="range"
          min="-3"
          max="3"
          value={pitch}
          style={{ background: sliderBackground(pitch, -3, 3) }}
          onChange={(event) => onPitchChange(Number(event.target.value))}
        />

        <label htmlFor="format">Audio format</label>
        <select
          id="format"
          value={format}
          onChange={(event) => onFormatChange(event.target.value)}
        >
          <option value="wav">WAV · 24 kHz</option>
          <option value="mp3">MP3</option>
        </select>
      </div>
    </section>
  )
}
