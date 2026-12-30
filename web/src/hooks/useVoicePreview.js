import { useCallback, useEffect, useRef, useState } from 'react'

export function useVoicePreview(onError) {
  const audioRef = useRef(null)
  const keyRef = useRef(null)
  const [activeKey, setActiveKey] = useState(null)
  const [previewState, setPreviewState] = useState('idle') // 'idle' | 'loading' | 'playing'

  const stop = useCallback(() => {
    const audio = audioRef.current
    if (audio) {
      audio.onpause = null
      audio.onended = null
      audio.pause()
      audioRef.current = null
    }
    keyRef.current = null
    setActiveKey(null)
    setPreviewState('idle')
  }, [])

  useEffect(() => stop, [stop])

  const togglePreview = useCallback(
    async (voiceId, buttonKey = voiceId) => {
      if (keyRef.current === buttonKey && audioRef.current) {
        audioRef.current.pause()
        return
      }
      if (audioRef.current) {
        audioRef.current.pause()
      }
      const audio = new Audio('/api/voices/' + voiceId + '/preview')
      audioRef.current = audio
      keyRef.current = buttonKey
      setActiveKey(buttonKey)
      setPreviewState('loading')

      const reset = () => {
        if (audioRef.current === audio) {
          audioRef.current = null
          keyRef.current = null
          setActiveKey(null)
          setPreviewState('idle')
        }
      }
      audio.onpause = reset
      audio.onended = reset

      try {
        await audio.play()
        if (audioRef.current === audio) {
          setPreviewState('playing')
        }
      } catch {
        reset()
        onError?.('Preview unavailable. Check the voice download and try again.')
      }
    },
    [onError],
  )

  return { activeKey, previewState, togglePreview, stop }
}
