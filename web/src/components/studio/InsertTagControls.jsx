import { useState } from 'react'
import { Plus } from 'lucide-react'
import { EMOTION_OPTIONS, PAUSE_OPTIONS } from '../../utils/scriptUtils.js'

export function InsertTagControls({ onInsert }) {
  const [selectedPause, setSelectedPause] = useState('')
  const [selectedEmotion, setSelectedEmotion] = useState('')

  return (
    <div className="insert-controls">
      <div className="insert-pair">
        <select
          id="insert-pause"
          aria-label="Insert pause"
          value={selectedPause}
          onChange={(event) => setSelectedPause(event.target.value)}
        >
          <option value="" disabled>
            Insert pause
          </option>
          {PAUSE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!selectedPause}
          aria-label="Insert selected pause"
          title="Insert selected pause"
          onClick={() => onInsert(selectedPause, false)}
        >
          <Plus aria-hidden="true" />
        </button>
      </div>
      <div className="insert-pair">
        <select
          id="insert-emotion"
          aria-label="Add emotion"
          value={selectedEmotion}
          onChange={(event) => setSelectedEmotion(event.target.value)}
        >
          <option value="" disabled>
            Emotion
          </option>
          {EMOTION_OPTIONS.map((emotion) => (
            <option key={emotion} value={emotion}>
              {emotion}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!selectedEmotion}
          aria-label="Insert selected emotion"
          title="Insert selected emotion"
          onClick={() => onInsert(selectedEmotion, true)}
        >
          <Plus aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
