// The token lives in sessionStorage, so it is cleared when the browser tab is closed.
const TOKEN_KEY = 'mailflow_token';

export const getToken = () => sessionStorage.getItem(TOKEN_KEY);
export const setToken = (token) => sessionStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => sessionStorage.removeItem(TOKEN_KEY);

// Empty in development (the Vite proxy handles /api). In production, set VITE_API_URL
// to the backend address, for example https://mailflow-api.onrender.com
const API_BASE = `${(import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '')}/api`;

async function request(path, { method = 'GET', body } = {}) {
  const token = getToken();
  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the server. Check that the backend is running.');
  }

  const data = await response.json().catch(() => null);

  // An expired or invalid session sends the user back to the login page.
  if (response.status === 401 && path !== '/auth/login') {
    clearToken();
    window.location.assign('/login');
  }

  if (!response.ok) {
    const error = new Error(data?.message || 'Request failed. Check that the backend is running.');
    error.data = data;
    throw error;
  }

  return data;
}

export const login = (email, password) => request('/auth/login', { method: 'POST', body: { email, password } });
export const sendMail = (mail) => request('/mail/send', { method: 'POST', body: mail });
export const getHistory = () => request('/mail/history');
