import { authHeaders } from './lib/api';

// POST to our own /api routes, always with the signed-in user's token.
export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: authHeaders().Authorization },
    body: JSON.stringify(body),
  });

  let data: { error?: string } | null = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON response */
  }

  if (!res.ok) {
    if (res.status === 404) {
      throw new Error('API route not found. /api routes only work on a deployed Vercel preview, not on npm run dev.');
    }
    if (res.status === 401 || res.status === 403) {
      throw new Error(data?.error || 'Not authorized. Try signing out and back in.');
    }
    throw new Error(data?.error || res.statusText || 'Request failed');
  }
  return data as T;
}