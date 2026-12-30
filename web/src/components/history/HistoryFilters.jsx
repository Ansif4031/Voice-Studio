import {
  ArrowDownAZ,
  ArrowDownWideNarrow,
  ArrowDownZA,
  ArrowUpNarrowWide,
  RotateCcw,
  Search,
} from 'lucide-react'
import { collator } from '../../utils/historyUtils.js'

export function HistoryFilters({
  formRef,
  filters,
  ascending,
  projects,
  voices,
  countText,
  ready,
  onQueryChange,
  onFilterChange,
  onSortChange,
  onToggleDirection,
  onReset,
}) {
  const sortedVoices = [...voices].sort((a, b) => collator.compare(a.name, b.name))
  const hasQuery = Boolean(filters.q.trim())
  const hasSort = Boolean(filters.sort)

  const dirTitle = ascending
    ? 'Ascending · switch to descending'
    : 'Descending · switch to ascending'

  const DirectionIcon =
    filters.sort === 'name'
      ? ascending
        ? ArrowDownAZ
        : ArrowDownZA
      : ascending
        ? ArrowUpNarrowWide
        : ArrowDownWideNarrow

  return (
    <form
      ref={formRef}
      className="history-filters"
      role="search"
      onSubmit={(event) => event.preventDefault()}
      onReset={(event) => {
        event.preventDefault()
        onReset()
      }}
    >
      <label className="recording-search">
        <Search aria-hidden="true" />
        <input
          type="search"
          name="q"
          placeholder="Search names, scripts, projects or voices"
          aria-label="Search recordings"
          maxLength={120}
          value={filters.q}
          onChange={(event) => onQueryChange(event.target.value)}
        />
      </label>

      <div className="history-sort">
        <select
          name="sort"
          aria-label="Sort recordings by"
          value={filters.sort}
          onChange={(event) => onSortChange(event.target.value)}
        >
          <option value="" hidden={!hasQuery && hasSort}>
            {hasQuery ? 'Relevance' : 'Date'}
          </option>
          <option value="date" hidden={!hasQuery && !hasSort}>
            Date
          </option>
          <option value="name">Name</option>
          <option value="duration">Duration</option>
        </select>
        <button
          type="button"
          id="direction"
          aria-label={dirTitle}
          title={dirTitle}
          disabled={!ready}
          onClick={onToggleDirection}
        >
          <DirectionIcon aria-hidden="true" />
        </button>
      </div>

      <div className="history-options">
        <select
          id="project"
          name="project"
          aria-label="Filter by project"
          value={filters.project}
          onChange={(event) => onFilterChange('project', event.target.value)}
        >
          <option value="">All projects</option>
          {projects.map((project) => (
            <option key={project.id} value={String(project.id)}>
              {project.name}
            </option>
          ))}
        </select>

        <select
          name="voice"
          aria-label="Filter by voice"
          value={filters.voice}
          onChange={(event) => onFilterChange('voice', event.target.value)}
        >
          <option value="">All voices</option>
          {sortedVoices.map((voice) => (
            <option key={voice.id} value={voice.id}>
              {voice.name}
            </option>
          ))}
        </select>

        <select
          name="format"
          aria-label="Audio format"
          value={filters.format}
          onChange={(event) => onFilterChange('format', event.target.value)}
        >
          <option value="">All formats</option>
          <option value="wav">WAV</option>
          <option value="mp3">MP3</option>
        </select>

        <select
          name="period"
          aria-label="Date created"
          value={filters.period}
          onChange={(event) => onFilterChange('period', event.target.value)}
        >
          <option value="">All dates</option>
          <option value="1">Today</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
        </select>

        <select
          name="edits"
          aria-label="Edit status"
          value={filters.edits}
          onChange={(event) => onFilterChange('edits', event.target.value)}
        >
          <option value="">All versions</option>
          <option value="edited">Edited only</option>
          <option value="original">Unedited only</option>
        </select>
      </div>

      <div className="history-summary">
        <small id="count" role="status">
          {countText}
        </small>
        <button type="reset">
          <RotateCcw aria-hidden="true" />
          Reset filters
        </button>
      </div>
    </form>
  )
}
