import { clearSession } from './auth'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

// The message to show for a failed request
export const errText = (err: unknown, fallback = 'Something went wrong') =>
  err instanceof Error ? err.message : fallback

export function authHeaders(): Record<string, string> {
  const token = localStorage.getItem('loopvet_token')
  return {
    'Content-Type': 'application/json',
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token || SUPABASE_ANON_KEY}`,
  }
}

// Low-level call. `path` is relative to the Supabase URL, e.g. '/rest/v1/clients?...'
// or '/storage/v1/object/pet-photos/abc.jpg'. Returns the raw Response so callers
// can read headers or send files. Handles an expired session in one place.
export async function request(path: string, init: RequestInit = {}): Promise<Response> {
  let res: Response
  try {
    res = await fetch(`${SUPABASE_URL}${path}`, {
      ...init,
      headers: { ...authHeaders(), ...(init.headers as Record<string, string>) },
    })
  } catch {
    // fetch only throws when the request never reached the server (no Wi-Fi, no signal)
    window.dispatchEvent(new Event('loopvet:offline'))
    const saving = init.method && init.method !== 'GET'
    throw new Error(
      saving
        ? 'No connection — this was NOT saved. Try again when the connection is back.'
        : 'No connection — could not load. Try again when the connection is back.'
    )
  }
  window.dispatchEvent(new Event('loopvet:online'))

  if (res.status === 401) {
    clearSession()
    window.location.href = '/login?expired=1'
    throw new Error('Session expired')
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.message || res.statusText)
  }
  return res
}

// Read rows. `path` is everything after /rest/v1/, e.g. 'clients?archived=eq.false'
export async function sbGet<T = unknown>(path: string): Promise<T> {
  const res = await request(`/rest/v1/${path}`, { headers: { Accept: 'application/json' } })
  return res.json()
}

// Insert a row and get it back
export async function sbPost<T = unknown>(table: string, data: unknown): Promise<T[]> {
  const res = await request(`/rest/v1/${table}`, {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(data),
  })
  // Database functions that return nothing (e.g. rpc/merge_clients) answer with an
  // empty body, which is a success, not an error
  const text = await res.text()
  return text ? JSON.parse(text) : []
}

// Update rows and get them back. `path` like 'clients?id=eq.123'
export async function sbPatch<T = unknown>(path: string, data: unknown): Promise<T[]> {
  const res = await request(`/rest/v1/${path}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(data),
  })
  return res.json()
}

// Delete rows and return them. An empty array means nothing was deleted
// (usually a database permission rule), so callers should check for that.
export async function sbDelete<T = unknown>(path: string): Promise<T[]> {
  const res = await request(`/rest/v1/${path}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=representation' },
  })
  return res.json()
}


// Read every row of a large query, 1000 at a time (the server caps each response).
// `path` must not contain its own `limit=`.
export async function sbGetAll<T = unknown>(path: string, pageSize = 1000): Promise<T[]> {
  const all: T[] = []
  for (let from = 0; ; from += pageSize) {
    const res = await request(`/rest/v1/${path}`, {
      headers: {
        Accept: 'application/json',
        Prefer: 'count=exact',
        'Range-Unit': 'items',
        Range: `${from}-${from + pageSize - 1}`,
      },
    })
    const rows: T[] = await res.json()
    all.push(...rows)
    const total = Number((res.headers.get('content-range') || '').split('/')[1])
    if (rows.length < pageSize || (!isNaN(total) && all.length >= total)) break
  }
  return all
}