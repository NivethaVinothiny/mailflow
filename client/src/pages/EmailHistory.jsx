import { useEffect, useState } from 'react';
import Notification from '../components/Notification.jsx';
import { getHistory } from '../services/api.js';

export default function EmailHistory() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getHistory()
      .then((data) => setHistory(data.history))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section>
      <h1>Email History</h1>
      <p className="muted">
        The latest 100 attempts. Success means the mail server accepted the message, not that it reached the inbox.
      </p>

      {error && <Notification>{error}</Notification>}
      {loading && <p>Loading history…</p>}
      {!loading && !error && history.length === 0 && <p className="card">No emails have been sent yet.</p>}

      {history.length > 0 && (
        <div className="card table-card">
          <table>
            <thead>
              <tr>
                <th>Subject</th>
                <th>Recipients</th>
                <th>Date and time</th>
                <th>Status</th>
                <th>Error details</th>
              </tr>
            </thead>
            <tbody>
              {history.map((item) => (
                <tr key={item._id}>
                  <td data-label="Subject">{item.subject}</td>
                  <td data-label="Recipients" className="scroll">
                    <div>{item.recipients.join(', ')}</div>
                  </td>
                  <td data-label="Date and time">{new Date(item.timestamp).toLocaleString()}</td>
                  <td data-label="Status">
                    <span className={`badge ${item.status.toLowerCase()}`}>{item.status}</span>
                  </td>
                  <td data-label="Error details" className="scroll errors">
                    <div>{item.errorMessage || '—'}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
