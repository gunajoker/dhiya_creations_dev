// Tiny fetch wrapper: adds the login token, parses JSON, throws Error(message) on failures.
const TOKEN_KEY = 'shop_token';
const BASE = import.meta.env.VITE_API_URL || ''; // empty = same origin (Vite proxy in dev, Node server in prod)

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

// `quiet: true` (used by the pages inside the tracking iframes): a 401 is only thrown, it does not log the shopper out.
// The thrown Error carries the HTTP status as `err.status`.
export async function api(path, { method = 'GET', body, form, quiet = false } = {}) {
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
    if (res.status === 401 && token && !quiet) window.dispatchEvent(new Event('auth:expired'));
    const err = new Error(data?.message || 'Something went wrong');
    err.status = res.status;
    throw err;
  }
  return data;
}

// Uploaded images are served by the API server as "/uploads/...".
export const imageSrc = (p) => (p && p.startsWith('/uploads/') ? BASE + p : p || '');

// Downloads a file the API generates (Excel exports etc.) with the login token, then saves it in the browser.
// The file name comes from the server's Content-Disposition header; `fallbackName` is used if there is none.
export async function download(path, fallbackName = 'download') {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, { headers });
  } catch {
    throw new Error('Cannot reach the server. Is it running?');
  }
  if (!res.ok) {
    if (res.status === 401 && token) window.dispatchEvent(new Event('auth:expired'));
    const data = await res.json().catch(() => null);
    throw new Error(data?.message || 'Download failed');
  }
  const name = /filename="?([^";]+)"?/i.exec(res.headers.get('Content-Disposition') || '')?.[1] || fallbackName;
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return name;
}
