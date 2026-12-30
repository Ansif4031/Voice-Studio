import { Link } from 'react-router-dom'

export function EmptyState({ message, linkLabel, linkTo }) {
  return (
    <div className="empty">
      {message}
      <Link to={linkTo}>{linkLabel}</Link>
    </div>
  )
}
