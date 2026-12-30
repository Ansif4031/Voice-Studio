const WAVE_PATHS = Array.from({ length: 26 }, (_, i) => {
  const c1 = 135 - i * 3
  const s1 = 10 + i * 5
  const s2 = 130 - i * 5
  return `M0 60 C160 60 175 ${c1} 300 60 S450 ${s1} 550 60 S700 ${s2} 840 50`
})

export function HeroWave() {
  return (
    <svg viewBox="0 0 840 120" aria-hidden="true" fill="none" stroke="url(#ink)" strokeWidth=".9">
      <defs>
        <linearGradient id="ink">
          <stop stopColor="#906bff" stopOpacity="0" />
          <stop offset=".48" stopColor="#865aff" />
          <stop offset=".83" stopColor="#6caaff" />
          <stop offset="1" stopColor="#90beff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {WAVE_PATHS.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
