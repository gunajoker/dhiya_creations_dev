// Tiny fetch wrapper: adds the login token, parses JSON, throws Error(message) on failures.
const TOKEN_KEY = 'shop_token';
const BASE = import.meta.env.VITE_API_URL || ''; // empty = same origin (Vite proxy in dev, Node server in prod)

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (form) {
    payload = form; // FormData: the browser sets the multipart header itself
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, { method, headers, body: payload });
  } catch {
    throw new Error('Cannot reach the server. Is it running?');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token) window.dispatchEvent(new Event('auth:expired'));
    throw new Error(data?.message || 'Something went wrong');
  }
  return data;
}

// Uploaded images are served by the API server as "/uploads/...".
export const imageSrc = (p) => (p && p.startsWith('/uploads/') ? BASE + p : p || '');
