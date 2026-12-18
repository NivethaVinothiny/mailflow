export const MAX_RECIPIENTS = 100;
export const MAX_SUBJECT = 200;
export const MAX_BODY = 50000;

const EMAIL_PATTERN = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/;

export function isValidEmail(value) {
  return typeof value === 'string' && value.length <= 254 && EMAIL_PATTERN.test(value);
}

// Accepts "a@x.com, b@y.com" or ["a@x.com", "b@y.com"].
// Returns unique addresses, ignoring differences in letter case.
export function parseRecipients(input) {
  const items = Array.isArray(input) ? input : typeof input === 'string' ? input.split(',') : [];
  const unique = new Map();

  for (const item of items) {
    const email = typeof item === 'string' ? item.trim() : '';
    if (email) unique.set(email.toLowerCase(), email.toLowerCase());
  }

  return [...unique.values()];
}

export function validateMail({ recipients, subject, body } = {}) {
  const list = parseRecipients(recipients);
  const invalid = list.filter((email) => !isValidEmail(email));
  const cleanSubject = typeof subject === 'string' ? subject.trim() : '';
  const cleanBody = typeof body === 'string' ? body.trim() : '';

  let error = '';
  if (!list.length) error = 'Add at least one recipient email address';
  else if (list.length > MAX_RECIPIENTS) error = `You can send to at most ${MAX_RECIPIENTS} recipients at a time`;
  else if (invalid.length) error = `Invalid email address: ${invalid.join(', ')}`;
  else if (!cleanSubject) error = 'Subject is required';
  else if (cleanSubject.length > MAX_SUBJECT) error = `Subject must be ${MAX_SUBJECT} characters or fewer`;
  else if (/[\r\n]/.test(cleanSubject)) error = 'Subject must be a single line';
  else if (!cleanBody) error = 'Email body is required';
  else if (cleanBody.length > MAX_BODY) error = `Email body must be ${MAX_BODY} characters or fewer`;

  return { error, data: { recipients: list, subject: cleanSubject, body: cleanBody } };
}
