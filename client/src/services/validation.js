// Same rules as the server, so users see mistakes before submitting.
const EMAIL_PATTERN = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/;

export const MAX_RECIPIENTS = 100;

export const isValidEmail = (value) => value.length <= 254 && EMAIL_PATTERN.test(value);

export function parseRecipients(text) {
  const unique = new Map();
  text
    .split(',')
    .map((email) => email.trim())
    .filter(Boolean)
    .forEach((email) => unique.set(email.toLowerCase(), email.toLowerCase()));
  return [...unique.values()];
}
