import { Link } from 'react-router-dom'
import { Check, Play } from 'lucide-react'
import { VoiceOrb } from '../common/VoiceOrb.jsx'

export function VoiceCard({ voice, isSelected, editId, isPreviewActive, previewState, onPreview }) {
  const sourceLabel =
    voice.kind === 'pack'
      ? 'Pack'
      : voice.kind === 'reference'
        ? 'Recording'
        : 'US English'

  const applyTo = `/?voice=${voice.id}${editId ? '&edit=' + editId : ''}`

  const previewContent =
    isPreviewActive && previewState === 'loading' ? (
      '…'
    ) : isPreviewActive && previewState === 'playing' ? (
      'Ⅱ'
    ) : (
      <Play aria-hidden="true" />
    )

  return (
    <div className="person">
      <VoiceOrb voice={voice} />
      <div>
        <span>{voice.name}</span>
        <small>
          {voice.gender} · {sourceLabel}
        </small>
      </div>
      <button
        type="button"
        aria-label={'Preview ' + voice.name}
        title={isPreviewActive ? 'Stop preview' : 'Preview'}
        onClick={() => onPreview(voice.id)}
      >
        {previewContent}
      </button>
      <Link className="apply" to={applyTo}>
        {isSelected ? (
          <>
            <Check aria-hidden="true" />
            Selected
          </>
        ) : (
          'Apply'
        )}
      </Link>
    </div>
  )
}
