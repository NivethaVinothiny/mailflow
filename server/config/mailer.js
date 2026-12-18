export function getMailConfig() {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM?.trim();

  if (!apiKey || !from) {
    return { error: 'Email delivery is not configured. Set RESEND_API_KEY and RESEND_FROM in server/.env.' };
  }

  return {
    apiKey,
    from,
    apiUrl: (process.env.RESEND_API_URL || 'https://api.resend.com/emails').trim(),
  };
}

export async function sendWithResend({ apiKey, apiUrl, from, to, subject, text }) {
  let response;
  try {
    response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to: [to], subject, text }),
      signal: AbortSignal.timeout(20000),
    });
  } catch (error) {
    throw new Error(error.name === 'TimeoutError' ? 'Resend timed out' : `Could not reach Resend: ${error.message}`);
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const reason = payload?.message || payload?.error || `Resend returned HTTP ${response.status}`;
    throw new Error(reason);
  }
  if (!payload?.id) {
    throw new Error('Resend returned a successful response without a message ID');
  }
  return payload.id;
}
