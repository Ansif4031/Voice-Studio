export function VoiceOrb({ voice }) {
  const hueClass = voice?.kind === 'builtin' ? ` ${voice.name}` : ''
  return <b className={`orb${hueClass}`} />
}
