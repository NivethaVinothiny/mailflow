import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import Notification from '../components/Notification.jsx';
import { getToken, login, setToken } from '../services/api.js';
import { isValidEmail } from '../services/validation.js';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState('');
  const demoEmail = 'admin@gmail.com';
  const demoPassword = 'admin123';

  if (getToken()) return <Navigate to="/compose" replace />;

  async function copyDemo(value, field) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(field);
      window.setTimeout(() => setCopied(''), 1500);
    } catch {
      setCopied('');
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!email.trim() || !password) return setError('Email and password are required');
    if (!isValidEmail(email.trim())) return setError('Enter a valid email address');

    setError('');
    setLoading(true);
    try {
      const { token } = await login(email.trim(), password);
      setToken(token);
      navigate('/compose', { replace: true });
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <main className="login">
      <form className="card" onSubmit={handleSubmit} noValidate>
        <h1 className="brand">MailFlow</h1>
        <p className="muted">Sign in to the admin panel</p>

        {error && <Notification>{error}</Notification>}

        <label htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button className="button" disabled={loading}>
          {loading ? 'Signing in…' : 'Log in'}
        </button>

        <section className="demo-credentials" aria-labelledby="demo-credentials-title">
          <h2 id="demo-credentials-title">Demo Admin Credentials</h2>
          <div className="demo-credential">
            <span><strong>Email</strong><code>{demoEmail}</code></span>
            <button type="button" className="copy-button" onClick={() => copyDemo(demoEmail, 'email')}>
              {copied === 'email' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div className="demo-credential">
            <span><strong>Password</strong><code>{demoPassword}</code></span>
            <button type="button" className="copy-button" onClick={() => copyDemo(demoPassword, 'password')}>
              {copied === 'password' ? 'Copied' : 'Copy'}
            </button>
          </div>
        </section>
      </form>
    </main>
  );
}
