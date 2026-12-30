export async function api(path, body, method = body ? 'POST' : 'GET') {
  const isJson = body && !(body instanceof FormData)
  const response = await fetch('/api/' + path, {
    method,
    signal: AbortSignal.timeout(path === 'voices' && body ? 600000 : 30000),
    headers: isJson ? { 'Content-Type': 'application/json' } : {},
    body: isJson ? JSON.stringify(body) : body,
  })
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('The local API is unavailable. Run ./start.sh and open the Studio address.')
  }
  const data = await response.json()
  if (!response.ok) {
    throw new Error(typeof data.detail === 'string' ? data.detail : 'Check the submitted fields.')
  }
  return data
}
