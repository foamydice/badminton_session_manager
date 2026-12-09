const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export function getToken() {
  try {
    return localStorage.getItem('token');
  } catch {
    return null;
  }
}

// Small wrapper around fetch: adds the token and turns errors into exceptions.
export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong');
    err.status = res.status;
    throw err;
  }
  return data;
}
