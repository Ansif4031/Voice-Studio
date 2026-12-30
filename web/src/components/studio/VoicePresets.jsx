import { Plus, SquarePen, Trash2 } from 'lucide-react'

export function VoicePresets({
  presets,
  selectedPresetId,
  disabled,
  statusText,
  onSelectPreset,
  onSaveNew,
  onEditSelected,
  onDeleteSelected,
}) {
  const hasSelection = Boolean(selectedPresetId)

  return (
    <div className="presets">
      <div className="preset-heading">
        <label htmlFor="preset">Voice preset</label>
        <button
          id="save-preset"
          type="button"
          disabled={disabled}
          onClick={onSaveNew}
        >
          <Plus aria-hidden="true" />
          Save as new
        </button>
      </div>
      <div className="preset-picker">
        <select
          id="preset"
          disabled={disabled}
          value={selectedPresetId}
          onChange={(event) => onSelectPreset(event.target.value)}
        >
          <option value="">Custom settings</option>
          {presets.map((preset) => (
            <option key={preset.id} value={String(preset.id)}>
              {preset.name}
            </option>
          ))}
        </select>
        <button
          id="edit-preset"
          type="button"
          disabled={disabled || !hasSelection}
          aria-label="Update preset"
          title="Update preset"
          onClick={onEditSelected}
        >
          <SquarePen aria-hidden="true" />
        </button>
        <button
          id="delete-preset"
          type="button"
          disabled={disabled || !hasSelection}
          aria-label="Delete preset"
          title="Delete preset"
          onClick={onDeleteSelected}
        >
          <Trash2 aria-hidden="true" />
        </button>
      </div>
      <small id="preset-status" role="status">
        {statusText}
      </small>
    </div>
  )
}
