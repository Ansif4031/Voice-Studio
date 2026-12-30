export function getNumericEditId(searchParams) {
  const edit = searchParams.get('edit') || ''
  return /^\d+$/.test(edit) ? edit : ''
}

export function getPositivePage(searchParams) {
  const requested = Number(searchParams.get('page'))
  return Number.isInteger(requested) && requested > 0 ? requested : 1
}

export function readStoredDraft(editId) {
  const key = editId ? 'studio.edit.' + editId : 'studio.draft'
  try {
    return JSON.parse(sessionStorage.getItem(key) || '{}')
  } catch {
    return {}
  }
}

export function writeStoredDraft(storageKey, data) {
  sessionStorage.setItem(storageKey, JSON.stringify(data))
}

export function removeStoredDraft(storageKey) {
  sessionStorage.removeItem(storageKey)
}
