import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageHero } from '../components/layout/PageHero.jsx'
import { StatusNote } from '../components/common/StatusNote.jsx'
import { HistoryFilters } from '../components/history/HistoryFilters.jsx'
import { HistoryRow } from '../components/history/HistoryRow.jsx'
import { DeleteRecordingDialog } from '../components/history/DeleteRecordingDialog.jsx'
import { Pagination } from '../components/common/Pagination.jsx'
import { EmptyState } from '../components/common/EmptyState.jsx'
import { api } from '../utils/api.js'
import {
  LEGACY_SORTS,
  PAGE_SIZE,
  buildHistoryIndex,
  filterAndSortHistory,
  loadAllHistory,
} from '../utils/historyUtils.js'

const VALID_SORTS = new Set(['', 'date', 'name', 'duration'])
const VALID_FORMATS = new Set(['', 'wav', 'mp3'])
const VALID_PERIODS = new Set(['', '1', '7', '30', '90'])
const VALID_EDITS = new Set(['', 'edited', 'original'])

function readInitialState(params) {
  const rawSort = params.get('sort') || ''
  const mappedSort = LEGACY_SORTS.has(rawSort) ? LEGACY_SORTS.get(rawSort) : rawSort
  const sort = VALID_SORTS.has(mappedSort) ? mappedSort : ''
  const format = params.get('format') || ''
  const period = params.get('period') || ''
  const edits = params.get('edits') || ''

  const ascending =
    params.get('dir') === 'asc' ||
    (!params.has('dir') && ['az', 'oldest', 'shortest', 'name'].includes(rawSort))

  return {
    page: Number.parseInt(params.get('page'), 10) || 1,
    ascending,
    filters: {
      q: params.get('q') || '',
      project: params.get('project') || '',
      voice: params.get('voice') || '',
      format: VALID_FORMATS.has(format) ? format : '',
      period: VALID_PERIODS.has(period) ? period : '',
      edits: VALID_EDITS.has(edits) ? edits : '',
      sort,
    },
  }
}

export default function HistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [initial] = useState(() => readInitialState(searchParams))

  const [note, setNote] = useState('')
  const [ready, setReady] = useState(false)
  const [projects, setProjects] = useState([])
  const [voices, setVoices] = useState([])
  const [rows, setRows] = useState([])

  const [filters, setFilters] = useState(initial.filters)
  const [debouncedQ, setDebouncedQ] = useState(initial.filters.q)
  const [ascending, setAscending] = useState(initial.ascending)
  const [requestedPage, setRequestedPage] = useState(initial.page)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const formRef = useRef(null)
  const resultsRef = useRef(null)

  useEffect(() => {
    document.title = 'Voice Studio · History'
  }, [])

  const loadData = useCallback(async () => {
    const [projectList, voiceList, historyRows] = await Promise.all([
      api('projects'),
      api('voices'),
      loadAllHistory(),
    ])
    setProjects(projectList)
    setVoices(voiceList)
    setRows(historyRows)

    setFilters((prev) => {
      const validProject =
        !prev.project || projectList.some((p) => String(p.id) === prev.project)
      const validVoice = !prev.voice || voiceList.some((v) => v.id === prev.voice)
      if (validProject && validVoice) return prev
      return {
        ...prev,
        project: validProject ? prev.project : '',
        voice: validVoice ? prev.voice : '',
      }
    })
    setReady(true)
  }, [])

  useEffect(() => {
    loadData().catch((error) => setNote(error.message))
  }, [loadData])

  // Debounce search query by 200ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(filters.q)
      if (filters.q !== debouncedQ) {
        setRequestedPage(1)
      }
    }, 200)
    return () => clearTimeout(timer)
  }, [filters.q, debouncedQ])

  const voiceMap = useMemo(
    () => new Map(voices.map((voice) => [voice.id, voice])),
    [voices],
  )

  const fuseIndex = useMemo(
    () => buildHistoryIndex(rows, voices),
    [rows, voices],
  )

  const effectiveFilters = useMemo(
    () => ({ ...filters, q: debouncedQ }),
    [filters, debouncedQ],
  )

  const filtered = useMemo(() => {
    if (!ready) return []
    return filterAndSortHistory({
      rows,
      index: fuseIndex,
      filters: effectiveFilters,
      ascending,
    })
  }, [ready, rows, fuseIndex, effectiveFilters, ascending])

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE)
  const page = Math.max(1, Math.min(requestedPage, totalPages || 1))
  const offset = (page - 1) * PAGE_SIZE
  const pageItems = filtered.slice(offset, offset + PAGE_SIZE)

  const query = useMemo(() => {
    const params = new URLSearchParams()
    const entries = [
      ['q', effectiveFilters.q],
      ['sort', effectiveFilters.sort],
      ['project', effectiveFilters.project],
      ['voice', effectiveFilters.voice],
      ['format', effectiveFilters.format],
      ['period', effectiveFilters.period],
      ['edits', effectiveFilters.edits],
    ]
    for (const [key, value] of entries) {
      if (value.trim()) params.set(key, value.trim())
    }
    if (effectiveFilters.sort || ascending) {
      params.set('dir', ascending ? 'asc' : 'desc')
    }
    return params
  }, [effectiveFilters, ascending])

  // Sync URL query params via React Router
  useEffect(() => {
    if (!ready) return
    const next = new URLSearchParams(query)
    if (page > 1) next.set('page', String(page))
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true })
  }, [ready, query, page, searchParams, setSearchParams])

  // Poll pending jobs when no modal is open and no audio is playing
  const hasPending = pageItems.some(
    (item) => item.status === 'queued' || item.status === 'running',
  )
  useEffect(() => {
    if (!ready || !hasPending) return undefined
    const timer = setInterval(() => {
      const dialogOpen = Boolean(document.querySelector('dialog[open]'))
      const audioPlaying = [...document.querySelectorAll('audio')].some(
        (audio) => !audio.paused,
      )
      if (!dialogOpen && !audioPlaying) {
        clearInterval(timer)
        loadData().catch((error) => setNote(error.message))
      }
    }, 3500)
    return () => clearInterval(timer)
  }, [ready, hasPending, loadData])

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
    setRequestedPage(1)
  }

  const handleSortChange = (value) => {
    setFilters((prev) => ({ ...prev, sort: value }))
    setAscending(value === 'name')
    setRequestedPage(1)
  }

  const handleToggleDirection = () => {
    setAscending((prev) => !prev)
    setRequestedPage(1)
  }

  const handleReset = () => {
    setFilters({
      q: '',
      project: '',
      voice: '',
      format: '',
      period: '',
      edits: '',
      sort: '',
    })
    setDebouncedQ('')
    setAscending(false)
    setRequestedPage(1)
  }

  const handleNavigatePage = (targetPage) => {
    setRequestedPage(targetPage)
    formRef.current?.scrollIntoView({ block: 'start' })
  }

  const handleConfirmDelete = async (recording) => {
    const audios = resultsRef.current?.querySelectorAll('audio') || []
    for (const audio of audios) {
      if (audio.getAttribute('src') === `/api/audio/${recording.id}`) {
        audio.pause()
      }
    }
    await api('history/' + recording.id, undefined, 'DELETE')
    const nextPage = pageItems.length === 1 ? Math.max(1, page - 1) : page
    setRows((prev) => prev.filter((item) => item.id !== recording.id))
    setRequestedPage(nextPage)
    setDeleteTarget(null)
  }

  const countText = !ready
    ? 'Loading recordings…'
    : pageItems.length
      ? `${offset + 1}–${offset + pageItems.length} of ${filtered.length}`
      : '0 results'

  const buildPageTo = (targetPage) => {
    const str = query.toString()
    return `/history?page=${targetPage}${str ? '&' + str : ''}`
  }

  return (
    <main className="wrap" id="history-page">
      <PageHero
        title="History"
        subtitle="Review and revisit your previous generations."
      />

      <section>
        <HistoryFilters
          formRef={formRef}
          filters={filters}
          ascending={ascending}
          projects={projects}
          voices={voices}
          countText={countText}
          ready={ready}
          onQueryChange={(value) => setFilters((prev) => ({ ...prev, q: value }))}
          onFilterChange={handleFilterChange}
          onSortChange={handleSortChange}
          onToggleDirection={handleToggleDirection}
          onReset={handleReset}
        />

        <div id="results" ref={resultsRef}>
          {ready && pageItems.length === 0 ? (
            query.size > 0 ? (
              <EmptyState
                message="No recordings match these filters."
                linkLabel="Clear filters"
                linkTo="/history"
              />
            ) : (
              <EmptyState
                message="No recordings yet."
                linkLabel="Open Studio"
                linkTo="/"
              />
            )
          ) : (
            pageItems.map((item) => (
              <HistoryRow
                key={item.id}
                item={item}
                voice={voiceMap.get(item.voice)}
                query={query}
                onDelete={setDeleteTarget}
                onProjectClick={(projId) => handleFilterChange('project', projId)}
              />
            ))
          )}
        </div>

        <Pagination
          page={page}
          totalPages={totalPages}
          buildTo={buildPageTo}
          onNavigate={handleNavigatePage}
        />
      </section>

      <StatusNote message={note} />

      <DeleteRecordingDialog
        recording={deleteTarget}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </main>
  )
}
