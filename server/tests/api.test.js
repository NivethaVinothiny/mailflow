// Integration tests. They need a running MongoDB and use a throwaway local SMTP server,
// so no real email is sent. Run with: npm test
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { SMTPServer } from 'smtp-server';
import { createApp } from '../app.js';
import Admin from '../models/Admin.js';
import EmailHistory from '../models/EmailHistory.js';

const MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/mailflow_test';
const password = 'test-only-password';
const delivered = [];
let smtp;
let server;
let base;
let token;

before(async () => {
  // The database is wiped below, so refuse anything that is not clearly a test database.
  assert.match(new URL(MONGO_URI).pathname, /_test$/, 'TEST_MONGO_URI database name must end in _test');

  smtp = new SMTPServer({
    authOptional: true,
    disabledCommands: ['STARTTLS', 'AUTH'],
    onRcptTo(address, session, done) {
      done(address.address.startsWith('reject') ? new Error('Mailbox unavailable') : undefined);
    },
    onData(stream, session, done) {
      let raw = '';
      stream.on('data', (chunk) => (raw += chunk));
      stream.on('end', () => {
        delivered.push({ to: session.envelope.rcptTo.map((r) => r.address), raw });
        done();
      });
    },
  });
  await new Promise((resolve) => smtp.listen(0, '127.0.0.1', resolve));

  Object.assign(process.env, {
    JWT_SECRET: 'test-only-secret-that-is-longer-than-32-characters',
    SMTP_HOST: '127.0.0.1',
    SMTP_PORT: String(smtp.server.address().port),
    SMTP_SECURE: 'false',
    SMTP_USER: '',
    SMTP_PASS: '',
    MAIL_FROM: 'MailFlow <sender@example.com>',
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
  smtp?.close();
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

test('send rejects invalid input without sending anything', async () => {
  const bad = [
    mail(''),
    mail('good@example.com, not-an-email'),
    { ...mail('a@example.com'), subject: ' ' },
    { ...mail('a@example.com'), subject: 'Hi\r\nBcc: x@example.com' },
    { ...mail('a@example.com'), body: '' },
    mail(Array.from({ length: 101 }, (_, i) => `u${i}@example.com`)),
  ];
  for (const body of bad) assert.equal((await call('/mail/send', { body })).status, 400);
  assert.equal(delivered.length, 0);
});

test('each recipient gets a private copy and duplicates are removed', async () => {
  const res = await call('/mail/send', { body: mail('alice@example.com, bob@example.com, ALICE@example.com') });
  assert.equal(res.data.status, 'Success');
  assert.equal(delivered.length, 2);
  for (const message of delivered) {
    assert.equal(message.to.length, 1);
    const other = message.to[0].toLowerCase() === 'alice@example.com' ? 'bob@example.com' : 'alice@example.com';
    assert.ok(!message.raw.toLowerCase().includes(other));
  }
});

test('partial and total failures are reported', async () => {
  const partial = await call('/mail/send', { body: mail('c@example.com, reject@example.com') });
  assert.equal(partial.data.status, 'Partial');
  assert.equal(partial.data.accepted, 1);

  const failed = await call('/mail/send', { body: mail('reject@example.com') });
  assert.equal(failed.status, 502);
  assert.equal(failed.data.status, 'Failed');
});

test('an unreachable mail server is recorded as Failed', async () => {
  const port = process.env.SMTP_PORT;
  process.env.SMTP_PORT = '1';
  const res = await call('/mail/send', { body: mail('d@example.com') });
  process.env.SMTP_PORT = port;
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
