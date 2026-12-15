import { useState } from 'react';
import Notification from '../components/Notification.jsx';
import { sendMail } from '../services/api.js';
import { isValidEmail, MAX_RECIPIENTS, parseRecipients } from '../services/validation.js';

const EMPTY = { recipients: '', subject: '', body: '' };

export default function ComposeMail() {
  const [form, setForm] = useState(EMPTY);
  const [notice, setNotice] = useState(null);
  const [sending, setSending] = useState(false);
  const recipients = parseRecipients(form.recipients);

  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  function validate() {
    const invalid = recipients.filter((email) => !isValidEmail(email));
    if (!recipients.length) return 'Add at least one recipient email address';
    if (recipients.length > MAX_RECIPIENTS) return `You can send to at most ${MAX_RECIPIENTS} recipients at a time`;
    if (invalid.length) return `Invalid email address: ${invalid.join(', ')}`;
    if (!form.subject.trim()) return 'Subject is required';
    if (!form.body.trim()) return 'Email body is required';
    return '';
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const error = validate();
    if (error) return setNotice({ type: 'error', message: error });

    setNotice(null);
    setSending(true);
    try {
      const data = await sendMail({ recipients, subject: form.subject, body: form.body });
      const complete = data.status === 'Success' && data.historySaved;
      setNotice({ ...data, type: complete ? 'success' : 'warning' });
      if (data.status === 'Success') setForm(EMPTY);
    } catch (err) {
      setNotice({ ...err.data, type: 'error', message: err.message });
    } finally {
      setSending(false);
    }
  }

  return (
    <section>
      <h1>Compose Mail</h1>
      <p className="muted">Each recipient gets a separate email and cannot see the other addresses.</p>

      {notice && (
        <Notification type={notice.type}>
          <p>{notice.message}</p>
          {notice.failed?.length > 0 && (
            <ul>
              {notice.failed.map((failure) => (
                <li key={failure.email}>
                  {failure.email}: {failure.reason}
                </li>
              ))}
            </ul>
          )}
          {notice.previewUrl && (
            <a href={notice.previewUrl} target="_blank" rel="noreferrer">
              Preview a test message on Ethereal
            </a>
          )}
        </Notification>
      )}

      <form className="card" onSubmit={handleSubmit} noValidate>
        <fieldset disabled={sending}>
          <label htmlFor="recipients">Recipients</label>
          <textarea
            id="recipients"
            name="recipients"
            rows="3"
            placeholder="alice@example.com, bob@example.com"
            value={form.recipients}
            onChange={update}
          />
          <small className="muted">
            Separate addresses with commas. {recipients.length} of {MAX_RECIPIENTS} added.
          </small>

          <label htmlFor="subject">Subject</label>
          <input id="subject" name="subject" maxLength="200" value={form.subject} onChange={update} />

          <label htmlFor="body">Message</label>
          <textarea id="body" name="body" rows="10" maxLength="50000" value={form.body} onChange={update} />

          <button className="button">
            {sending && <span className="spinner" aria-hidden="true" />}
            {sending ? 'Sending…' : 'Send Email'}
          </button>
        </fieldset>
      </form>
    </section>
  );
}
