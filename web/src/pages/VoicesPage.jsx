import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { FileUp } from 'lucide-react'
import { PageHero } from '../components/layout/PageHero.jsx'
import { StatusNote } from '../components/common/StatusNote.jsx'
import { VoiceFilters } from '../components/voices/VoiceFilters.jsx'
import { VoiceCard } from '../components/voices/VoiceCard.jsx'
import { VoiceUploadDialog } from '../components/voices/VoiceUploadDialog.jsx'
import { Pagination } from '../components/common/Pagination.jsx'
import { EmptyState } from '../components/common/EmptyState.jsx'
import { useVoicePreview } from '../hooks/useVoicePreview.js'
import { api } from '../utils/api.js'
import { PAGE_SIZE } from '../utils/historyUtils.js'
import {
  getNumericEditId,
  getPositivePage,
  readStoredDraft,
} from '../utils/storage.js'

const VALID_GENDERS = new Set(['', 'Female', 'Male'])
const VALID_SOURCES = new Set(['', 'builtin', 'reference', 'pack'])
const VALID_SORTS = new Set(['', 'asc', 'desc'])

function readFilters(searchParams) {
  const gender = searchParams.get('gender') || ''
  const source = searchParams.get('source') || ''
  const sort = searchParams.get('sort') || ''
  return {
    q: searchParams.get('q') || '',
    gender: VALID_GENDERS.has(gender) ? gender : '',
    source: VALID_SOURCES.has(source) ? source : '',
    sort: VALID_SORTS.has(sort) ? sort : '',
  }
}

export default function VoicesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const editId = getNumericEditId(searchParams)
  const page = getPositivePage(searchParams)
  const appliedFilters = useMemo(() => readFilters(searchParams), [searchParams])

  const [voices, setVoices] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [note, setNote] = useState('')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [draftFilters, setDraftFilters] = useState(appliedFilters)

  const { activeKey, previewState, togglePreview } = useVoicePreview(setNote)

  useEffect(() => {
    document.title = 'Voice Studio · Voice library'
  }, [])

  useEffect(() => {
    setDraftFilters(appliedFilters)
  }, [appliedFilters])

  const selectedVoiceId = useMemo(() => {
    const draft = readStoredDraft(editId)
    return draft.voice || 'af_heart'
  }, [editId])

  useEffect(() => {
    api('voices')
      .then((list) => {
        setVoices(list)
        setLoaded(true)
      })
      .catch((error) => setNote(error.message))
  }, [])

  const matches = useMemo(() => {
    const term = appliedFilters.q.trim().toLowerCase()
    const filtered = voices.filter(
      (voice) =>
        (!appliedFilters.source || appliedFilters.source === voice.kind) &&
        (!appliedFilters.gender || appliedFilters.gender === voice.gender) &&
        (voice.name.toLowerCase().includes(term) || voice.id.includes(term)),
    )
    if (appliedFilters.sort) {
      const direction = appliedFilters.sort === 'asc' ? 1 : -1
      filtered.sort((a, b) => direction * a.name.localeCompare(b.name))
    }
    return filtered
  }, [voices, appliedFilters])

  const totalPages = Math.ceil(matches.length / PAGE_SIZE)
  const offset = (page - 1) * PAGE_SIZE
  const pageItems = matches.slice(offset, offset + PAGE_SIZE)

  const buildQueryParams = (filters, targetPage) => {
    const query = new URLSearchParams()
    if (filters.q) query.set('q', filters.q)
    if (filters.gender) query.set('gender', filters.gender)
    if (filters.source) query.set('source', filters.source)
    if (filters.sort) query.set('sort', filters.sort)
    if (editId) query.set('edit', editId)
    if (targetPage && targetPage > 1) query.set('page', String(targetPage))
    return query
  }

  const handleApplyFilters = (nextFilters) => {
    setSearchParams(buildQueryParams(nextFilters, 1), { replace: true })
  }

  const handleResetFilters = () => {
    const query = editId ? { edit: editId } : {}
    setSearchParams(query, { replace: true })
  }

  const handlePageChange = (targetPage) => {
    setSearchParams(buildQueryParams(appliedFilters, targetPage), { replace: true })
  }

  const handleUpload = async (formData) => {
    const created = await api('voices', formData)
    const refreshed = await api('voices')
    setVoices(refreshed)
    setUploadOpen(false)
    const query = new URLSearchParams({ source: created.kind, q: created.name })
    if (editId) query.set('edit', editId)
    navigate('/voices?' + query.toString())
  }

  const countText = !loaded
    ? ''
    : pageItems.length
      ? `${offset + 1}–${offset + pageItems.length} of ${matches.length}`
      : '0 results'

  const clearFiltersTo = editId ? `/voices?edit=${editId}` : '/voices'

  return (
    <main className="wrap" id="voices-page">
      <PageHero
        title="Voice library"
        subtitle="Explore American English voices for your scripts."
      >
        <button
          id="open-upload"
          type="button"
          className="primary"
          onClick={() => setUploadOpen(true)}
        >
          <FileUp aria-hidden="true" />
          Upload voice
        </button>
      </PageHero>

      <section>
        <div className="bar">
          <h2>All voices</h2>
          <small id="count">{countText}</small>
        </div>

        <VoiceFilters
          filters={draftFilters}
          editId={editId}
          onChange={setDraftFilters}
          onSubmit={handleApplyFilters}
          onReset={handleResetFilters}
        />

        {loaded && pageItems.length === 0 ? (
          <div id="results">
            <EmptyState
              message="No matching voices."
              linkLabel="Clear filters"
              linkTo={clearFiltersTo}
            />
          </div>
        ) : (
          <div id="results" className={loaded ? 'voices' : undefined}>
            {pageItems.map((voice) => (
              <VoiceCard
                key={voice.id}
                voice={voice}
                isSelected={voice.id === selectedVoiceId}
                editId={editId}
                isPreviewActive={activeKey === voice.id}
                previewState={previewState}
                onPreview={(id) => togglePreview(id, id)}
              />
            ))}
          </div>
        )}

        <Pagination
          page={page}
          totalPages={totalPages}
          buildTo={(target) => {
            const str = buildQueryParams(appliedFilters, target).toString()
            return '/voices' + (str ? '?' + str : '')
          }}
          onNavigate={handlePageChange}
        />
      </section>

      <StatusNote message={note} />

      <VoiceUploadDialog
        open={uploadOpen}
        onUpload={handleUpload}
        onClose={() => setUploadOpen(false)}
      />
    </main>
  )
}
