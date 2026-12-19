import { randomBytes } from 'node:crypto';

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

const apiUrl = (process.env.API_URL || '').trim().replace(/\/+$/, '');
const frontendUrl = (process.env.FRONTEND_URL || '').trim().replace(/\/+$/, '');
const verifyEmail = (process.env.VERIFY_EMAIL || '').trim();
const verifyPassword = process.env.VERIFY_PASSWORD || '';

const results = [];

function record(name, passed, status = 'N/A') {
  results.push(passed);
  console.log(`${passed ? 'PASS' : 'FAIL'} ${name} (HTTP ${status})`);
}

async function fetchSafe(url, options) {
  try {
    const response = await fetch(url, options);
    let data = null;
    try {
      data = await response.json();
    } catch {}
    return { response, data };
  } catch {
    return { response: null, data: null };
  }
}

async function verifyHealth() {
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    if (!apiUrl) break;
    const { response, data } = await fetchSafe(`${apiUrl}/api/health`);
    if (response?.status === 200 && data?.status === 'ok' && data?.database === 'connected') {
      record('health', true, response.status);
      return;
    }
    if (attempt < 6) await sleep(15000);
  }
  record('health', false, apiUrl ? 'not-ok' : 'N/A');
}

async function verifyFrontends() {
  for (const path of ['/login', '/compose', '/history']) {
    if (!frontendUrl) {
      record(`frontend ${path}`, false);
      continue;
    }
    let response;
    try {
      response = await fetch(`${frontendUrl}${path}`);
    } catch {
      record(`frontend ${path}`, false);
      continue;
    }
    let html = '';
    try {
      html = await response.text();
    } catch {}
    record(`frontend ${path}`, response.status === 200 && html.includes('id="root"'), response.status);
  }
}

async function verifyCors() {
  if (!apiUrl || !frontendUrl) {
    record('CORS', false);
    return;
  }
  const { response } = await fetchSafe(`${apiUrl}/api/auth/login`, {
    method: 'OPTIONS',
    headers: { Origin: frontendUrl },
  });
  const allowedOrigin = response?.headers.get('access-control-allow-origin');
  record('CORS', response?.status >= 200 && response.status < 300 && allowedOrigin === frontendUrl, response?.status ?? 'N/A');
}

async function verifyWrongPassword() {
  if (!apiUrl) {
    record('wrong password login', false);
    return;
  }
  const { response, data } = await fetchSafe(`${apiUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: verifyEmail, password: randomBytes(16).toString('hex') }),
  });
  record('wrong password login', response?.status === 401 && data?.message === 'Incorrect email or password', response?.status ?? 'N/A');
}

async function verifyUnauthorizedHistory() {
  if (!apiUrl) {
    record('unauthorized history', false);
    return;
  }
  const { response } = await fetchSafe(`${apiUrl}/api/mail/history`);
  record('unauthorized history', response?.status === 401, response?.status ?? 'N/A');
}

async function verifyLoginAndHistory() {
  if (!apiUrl || !verifyEmail || !verifyPassword) {
    record('verification login', false);
    record('authorized history', false);
    return;
  }
  const login = await fetchSafe(`${apiUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: verifyEmail, password: verifyPassword }),
  });
  const token = typeof login.data?.token === 'string' ? login.data.token : '';
  record('verification login', login.response?.status === 200 && Boolean(token), login.response?.status ?? 'N/A');
  if (!token) {
    record('authorized history', false);
    return;
  }
  const history = await fetchSafe(`${apiUrl}/api/mail/history`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  record('authorized history', history.response?.status === 200 && Array.isArray(history.data?.history), history.response?.status ?? 'N/A');
}

await verifyHealth();
await verifyFrontends();
await verifyCors();
await verifyWrongPassword();
await verifyUnauthorizedHistory();
await verifyLoginAndHistory();

const passed = results.filter(Boolean).length;
console.log(`Summary: ${passed}/${results.length} checks passed`);
process.exitCode = results.every(Boolean) ? 0 : 1;
