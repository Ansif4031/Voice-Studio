import { Link } from 'react-router-dom'

export function GeneratedOutput({ output, error }) {
  if (error) {
    return <div id="output">{error}</div>
  }
  if (!output) {
    return <div id="output" />
  }

  const audioUrl = `/api/audio/${output.id}`

  return (
    <div id="output">
      <strong>{output.name}</strong>
      <audio controls src={audioUrl} />
      <a href={audioUrl} download={`${output.name}.${output.format}`}>
        Download {output.format.toUpperCase()}
      </a>
      <Link to={`/history?project=${output.project_id}`}>View history</Link>
    </div>
  )
}
