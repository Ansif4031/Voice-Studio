export function PageHero({ title, subtitle, children }) {
  return (
    <div className="hero">
      <h1>{title}</h1>
      <p>{subtitle}</p>
      {children}
    </div>
  )
}
