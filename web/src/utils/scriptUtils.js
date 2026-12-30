export const MAX_SCRIPT_LENGTH = 10000

export const PAUSE_OPTIONS = [
  { value: 'short pause', label: 'Short · 0.25s' },
  { value: 'pause', label: 'Standard · 0.5s' },
  { value: 'long pause', label: 'Long · 1.5s' },
]

export const EMOTION_OPTIONS = [
  'Curious',
  'Excited',
  'Happy',
  'Sad',
  'Serious',
  'Suspense',
  'Calm',
  'Angry',
  'Whisper',
]

const PAUSE_DURATIONS = {
  'short pause': 0.25,
  pause: 0.5,
  'long pause': 1.5,
}

export function estimateScriptStats(text, speed) {
  let seconds = 0
  const spoken = text
    .replace(/\[(short pause|pause|long pause)\]/gi, (_, pause) => {
      seconds += PAUSE_DURATIONS[pause.toLowerCase()]
      return ' '
    })
    .replace(/\[\/?(?:curious|excited|happy|sad|serious|suspense|calm|angry|whisper)\]/gi, ' ')
  const words = spoken.match(/\S+/g)?.length || 0
  return {
    length: text.length,
    seconds: Math.ceil(seconds + words / (2.5 * speed)),
  }
}

export function computeInsertedTag({ value, selectionStart, selectionEnd, tag, isEmotion, maxLength = MAX_SCRIPT_LENGTH }) {
  const normalized = tag.toLowerCase()
  const end = selectionEnd
  const start = isEmotion ? selectionStart : end
  const selected = value.slice(start, end)
  const opening = `[${normalized}]`
  const insertion = isEmotion ? `${opening}${selected}[/${normalized}]` : ` ${opening} `

  if (value.length - selected.length + insertion.length > maxLength) {
    return { error: 'Not enough space for this tag.' }
  }

  const nextValue = value.slice(0, start) + insertion + value.slice(end)
  const caretPos = isEmotion && !selected
    ? start + opening.length
    : start + insertion.length

  return { nextValue, cursorStart: caretPos, cursorEnd: caretPos }
}

export function sliderBackground(value, min, max) {
  const percent = ((value - min) / (max - min)) * 100
  return `linear-gradient(to right,var(--purple) ${percent}%,#e8e7f1 0)`
}
