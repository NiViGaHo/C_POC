export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function http<T = any>(path: string, init?: RequestInit): Promise<T> {
  const url = API_BASE ? `${API_BASE}${path}` : path;
  const res = await fetch(url, { credentials: 'include', ...init });
  if (!res.ok) {
    const txt = await res.text().catch(()=>'');
    throw new Error(`HTTP ${res.status}${txt ? ': ' + txt : ''}`);
  }
  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json') ? res.json() : (await res.text()) as any;
}

export const api = {
  get: <T>(p: string, init?: RequestInit) => http<T>(p, { ...init, method: 'GET' }),
  post:<T>(p: string, body: any, init?: RequestInit) => http<T>(p, {
    ...init, method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(init?.headers||{}) },
    body: JSON.stringify(body)
  }),
  put: <T>(p: string, body: any, init?: RequestInit) => http<T>(p, {
    ...init, method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...(init?.headers||{}) },
    body: JSON.stringify(body)
  })
};
