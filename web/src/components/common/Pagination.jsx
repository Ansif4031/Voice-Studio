import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export function Pagination({ page, totalPages, buildTo, onNavigate }) {
  if (totalPages < 1) return null

  const start = Math.max(1, Math.min(page - 1, totalPages - 2))
  const windowPages = Array.from(
    { length: Math.min(3, totalPages) },
    (_, index) => start + index,
  )

  const renderItem = (targetPage, content, label) => {
    if (targetPage < 1 || targetPage > totalPages) {
      return (
        <button key={label} type="button" disabled aria-label={label}>
          {content}
        </button>
      )
    }

    const handleClick = (event) => {
      if (!onNavigate) return
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      onNavigate(targetPage)
    }

    return (
      <Link
        key={label}
        to={buildTo(targetPage)}
        aria-label={label}
        aria-current={page === targetPage ? 'page' : undefined}
        onClick={handleClick}
      >
        {content}
      </Link>
    )
  }

  return (
    <nav aria-label="Pagination" className="pager">
      {renderItem(page - 1, <ChevronLeft aria-hidden="true" />, 'Previous page')}
      {windowPages.map((num) => renderItem(num, num, 'Page ' + num))}
      {renderItem(page + 1, <ChevronRight aria-hidden="true" />, 'Next page')}
    </nav>
  )
}
