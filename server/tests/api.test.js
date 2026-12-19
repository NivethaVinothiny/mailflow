// Integration tests for application behavior. Provider calls use a throwaway local
// HTTP server; they are not a claim of real Resend or inbox delivery.
import assert from 'node:assert/strict';
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import Admin from '../models/Admin.js';
import EmailHistory from '../models/EmailHistory.js';
import { seedAdmin } from '../utils/seedAdmin.js';

const MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/mailflow_test';
const password = 'test-only-password';
const delivered = [];
let provider;
let server;
let base;
let token;

before(async () => {
  assert.match(new URL(MONGO_URI).pathname, /_test$/, 'TEST_MONGO_URI database name must end in _test');

  provider = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      const payload = JSON.parse(raw);
      const to = payload.to[0];
      res.setHeader('Content-Type', 'application/json');
      if (req.headers.authorization !== 'Bearer test-resend-key') {
        res.statusCode = 401;
        res.end(JSON.stringify({ message: 'Unauthorized' }));
      } else if (to === 'reject@example.com') {
        res.statusCode = 422;
        res.end(JSON.stringify({ message: 'Mailbox unavailable' }));
      } else {
        delivered.push(payload);
        res.statusCode = 200;
        res.end(JSON.stringify({ id: `test-${delivered.length}` }));
      }
    });
  });
  await new Promise((resolve) => provider.listen(0, '127.0.0.1', resolve));

  Object.assign(process.env, {
    JWT_SECRET: 'test-only-secret-that-is-longer-than-32-characters',
    RESEND_API_KEY: 'test-resend-key',
    RESEND_FROM: 'MailFlow <sender@example.com>',
    RESEND_API_URL: `http://127.0.0.1:${provider.address().port}/emails`,
  });

  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Admin.deleteMany({}), EmailHistory.deleteMany({})]);
  await Admin.create({ email: 'admin@example.com', passwordHash: await bcrypt.hash(password, 12) });

  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  server?.close();
  provider?.close();
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

async function call(path, { body, auth = token, method = body ? 'POST' : 'GET' } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(auth && { Authorization: `Bearer ${auth}` }) },
    body: typeof body === 'string' ? body : body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
}

const mail = (recipients) => ({ recipients, subject: 'Hello', body: 'Test message' });

test('mail routes reject missing or forged tokens', async () => {
  assert.equal((await call('/mail/history')).status, 401);
  assert.equal((await call('/mail/history', { auth: 'forged.token.value' })).status, 401);
  assert.equal((await call('/mail/send', { body: mail('a@example.com') })).status, 401);
});

test('login validates input and checks the password', async () => {
  assert.equal((await call('/auth/login', { body: {} })).status, 400);
  assert.equal((await call('/auth/login', { body: { email: { $ne: null }, password: 'x' } })).status, 400);
  assert.equal((await call('/auth/login', { body: '{broken' })).status, 400);
  assert.equal((await call('/auth/login', { body: { email: 'admin@example.com', password: 'wrong' } })).status, 401);
  assert.equal((await call('/auth/login', { body: { email: 'nobody@example.com', password } })).status, 401);

  const ok = await call('/auth/login', { body: { email: 'ADMIN@example.com', password } });
  assert.equal(ok.status, 200);
  token = ok.data.token;
});

test('send rejects invalid input without calling the provider', async () => {
  const beforeCount = delivered.length;
  const bad = [
    mail(''),
    mail('good@example.com, not-an-email'),
    { ...mail('a@example.com'), subject: ' ' },
    { ...mail('a@example.com'), subject: 'Hi\r\nBcc: x@example.com' },
    { ...mail('a@example.com'), body: '' },
    mail(Array.from({ length: 101 }, (_, i) => `u${i}@example.com`)),
  ];
  for (const body of bad) assert.equal((await call('/mail/send', { body })).status, 400);
  assert.equal(delivered.length, beforeCount);
});

test('each recipient gets a separate private provider request and duplicates are removed', async () => {
  const beforeCount = delivered.length;
  const res = await call('/mail/send', { body: mail('alice@example.com, bob@example.com, ALICE@example.com') });
  assert.equal(res.data.status, 'Success');
  assert.equal(delivered.length - beforeCount, 2);
  assert.deepEqual(delivered.slice(beforeCount).map((m) => m.to[0]).sort(), ['alice@example.com', 'bob@example.com']);
});

test('partial and total failures are reported', async () => {
  const partial = await call('/mail/send', { body: mail('c@example.com, reject@example.com') });
  assert.equal(partial.data.status, 'Partial');
  assert.equal(partial.data.accepted, 1);

  const failed = await call('/mail/send', { body: mail('reject@example.com') });
  assert.equal(failed.status, 502);
  assert.equal(failed.data.status, 'Failed');
});

test('an unreachable provider is recorded as Failed', async () => {
  const url = process.env.RESEND_API_URL;
  process.env.RESEND_API_URL = 'http://127.0.0.1:1/emails';
  const res = await call('/mail/send', { body: mail('d@example.com') });
  process.env.RESEND_API_URL = url;
  assert.equal(res.data.status, 'Failed');
});

test('history returns saved records, newest first', async () => {
  const { status, data } = await call('/mail/history');
  assert.equal(status, 200);
  assert.deepEqual(data.history.map((h) => h.status), ['Failed', 'Failed', 'Partial', 'Success']);
  assert.match(data.history[2].errorMessage, /reject@example\.com/);
  assert.equal(data.history[3].body, 'Test message');
});

test('repeated failed logins are rate limited', async () => {
  let status;
  for (let i = 0; i < 11; i += 1) {
    status = (await call('/auth/login', { body: { email: 'admin@example.com', password: 'wrong' } })).status;
  }
  assert.equal(status, 429);
});

test('health endpoint needs no login and exposes no secrets', async () => {
  const { status, data } = await call('/health', { auth: null });
  assert.equal(status, 200);
  assert.deepEqual(data, { status: 'ok', database: 'connected' });
});

test('CORS allows only the configured origins, ignoring trailing slashes', async () => {
  const previous = process.env.CLIENT_URL;
  process.env.CLIENT_URL = 'https://app.netlify.app/, http://localhost:5173';
  const app = createApp().listen(0);
  await new Promise((resolve) => app.once('listening', resolve));
  const url = `http://127.0.0.1:${app.address().port}/api/health`;
  const allowed = await fetch(url, { headers: { Origin: 'https://app.netlify.app' } });
  const other = await fetch(url, { headers: { Origin: 'https://evil.example' } });
  app.close();
  process.env.CLIENT_URL = previous;
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://app.netlify.app');
  assert.equal(other.headers.get('access-control-allow-origin'), null);
});

test('with TRUST_PROXY, rate limits follow the forwarded visitor IP', async () => {
  process.env.TRUST_PROXY = '1';
  const app = createApp().listen(0);
  await new Promise((resolve) => app.once('listening', resolve));
  const attempt = (ip) =>
    fetch(`http://127.0.0.1:${app.address().port}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
      body: JSON.stringify({ email: 'admin@example.com', password: 'wrong' }),
    });
  let blocked;
  for (let i = 0; i < 11; i += 1) blocked = await attempt('203.0.113.7');
  const otherVisitor = await attempt('203.0.113.8');
  app.close();
  delete process.env.TRUST_PROXY;
  assert.equal(blocked.status, 429);
  assert.equal(otherVisitor.status, 401);
});

test('seedAdmin creates an admin when one does not exist', async () => {
  const email = 'seed-create@example.com';
  const seedPassword = `Seed!${randomBytes(18).toString('hex')}`;
  await Admin.deleteOne({ email });
  process.env.SEED_ADMIN_EMAIL = email;
  process.env.SEED_ADMIN_PASSWORD = seedPassword;
  const logs = [];
  const originalLog = console.log;
  const originalWarn = console.warn;
  console.log = (...args) => logs.push(args.join(' '));
  console.warn = (...args) => logs.push(args.join(' '));
  try {
    assert.equal(await seedAdmin(), 'seeded');
  } finally {
    console.log = originalLog;
    console.warn = originalWarn;
  }
  const admin = await Admin.findOne({ email }).lean();
  assert.ok(admin);
  assert.ok(await bcrypt.compare(seedPassword, admin.passwordHash));
  assert.ok(!logs.join('\n').includes(seedPassword));
  delete process.env.SEED_ADMIN_EMAIL;
  delete process.env.SEED_ADMIN_PASSWORD;
  await Admin.deleteOne({ email });
});

test('seedAdmin does not overwrite an existing admin', async () => {
  const email = 'seed-existing@example.com';
  const originalHash = await bcrypt.hash(`Existing!${randomBytes(18).toString('hex')}`, 12);
  await Admin.findOneAndUpdate(
    { email },
    { email, passwordHash: originalHash },
    { upsert: true, runValidators: true },
  );
  process.env.SEED_ADMIN_EMAIL = email;
  process.env.SEED_ADMIN_PASSWORD = `Replacement!${randomBytes(18).toString('hex')}`;
  assert.equal(await seedAdmin(), 'exists');
  const admin = await Admin.findOne({ email }).lean();
  assert.equal(admin.passwordHash, originalHash);
  delete process.env.SEED_ADMIN_EMAIL;
  delete process.env.SEED_ADMIN_PASSWORD;
  await Admin.deleteOne({ email });
});

test('seedAdmin skips invalid variables and warns without values', async () => {
  const invalidPassword = `Invalid!${randomBytes(18).toString('hex')}`;
  process.env.SEED_ADMIN_EMAIL = 'not-an-email';
  process.env.SEED_ADMIN_PASSWORD = invalidPassword;
  const warnings = [];
  const originalWarn = console.warn;
  console.warn = (...args) => warnings.push(args.join(' '));
  try {
    assert.equal(await seedAdmin(), 'skipped');
  } finally {
    console.warn = originalWarn;
  }
  assert.equal(warnings.length, 1);
  assert.doesNotMatch(warnings.join('\n'), /not-an-email|Invalid!/);
  delete process.env.SEED_ADMIN_EMAIL;
  delete process.env.SEED_ADMIN_PASSWORD;
});
