import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'

export function VoiceFilters({ filters, editId, onChange, onSubmit, onReset }) {
  const resetTo = editId ? `/voices?edit=${editId}` : '/voices'

  const handleSelectChange = (key, value) => {
    const next = { ...filters, [key]: value }
    onChange(next)
    onSubmit(next)
  }

  const handleFormSubmit = (event) => {
    event.preventDefault()
    onSubmit(filters)
  }

  const handleResetClick = (event) => {
    if (!onReset) return
    event.preventDefault()
    onReset()
  }

  return (
    <form
      className="voice-filters"
      role="search"
      action="/voices"
      onSubmit={handleFormSubmit}
    >
      <label>
        <Search aria-hidden="true" />
        <input
          type="search"
          name="q"
          aria-label="Search voices"
          placeholder="Search voices"
          maxLength={60}
          value={filters.q}
          onChange={(event) => onChange({ ...filters, q: event.target.value })}
        />
      </label>
      <select
        name="gender"
        aria-label="Voice gender"
        value={filters.gender}
        onChange={(event) => handleSelectChange('gender', event.target.value)}
      >
        <option value="">All genders</option>
        <option value="Female">Female</option>
        <option value="Male">Male</option>
      </select>
      <select
        name="source"
        aria-label="Source"
        value={filters.source}
        onChange={(event) => handleSelectChange('source', event.target.value)}
      >
        <option value="">All sources</option>
        <option value="builtin">Built-in</option>
        <option value="reference">Recordings</option>
        <option value="pack">Packs</option>
      </select>
      <select
        name="sort"
        aria-label="Sort voices"
        value={filters.sort}
        onChange={(event) => handleSelectChange('sort', event.target.value)}
      >
        <option value="">Default order</option>
        <option value="asc">Name A–Z</option>
        <option value="desc">Name Z–A</option>
      </select>
      {editId && <input type="hidden" name="edit" value={editId} />}
      <button type="submit" className="primary">
        Filter
      </button>
      <Link to={resetTo} onClick={handleResetClick}>
        Reset
      </Link>
    </form>
  )
}
