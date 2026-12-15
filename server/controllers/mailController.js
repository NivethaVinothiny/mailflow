import nodemailer from 'nodemailer';
import { createTransporter } from '../config/mailer.js';
import EmailHistory from '../models/EmailHistory.js';
import { validateMail } from '../utils/validation.js';

const BATCH_SIZE = 5;

// Each recipient gets a separate message, so nobody sees anyone else's address.
async function deliver({ recipients, subject, body }) {
  const failures = [];
  let previewUrl = '';
  let transporter;

  try {
    transporter = createTransporter();
    // Fails fast on a wrong host or password instead of retrying for every recipient.
    await transporter.verify();

    for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
      const batch = recipients.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map((to) =>
          transporter.sendMail({
            from: process.env.MAIL_FROM || process.env.SMTP_USER,
            to,
            subject,
            text: body,
          }),
        ),
      );

      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          failures.push({ email: batch[index], reason: result.reason.message });
        } else {
          // Only Ethereal returns a preview link; other providers return false.
          previewUrl ||= nodemailer.getTestMessageUrl(result.value) || '';
        }
      });
    }
  } catch (error) {
    failures.length = 0;
    failures.push(...recipients.map((email) => ({ email, reason: error.message })));
  } finally {
    transporter?.close();
  }

  return { failures, previewUrl };
}

export async function sendMail(req, res) {
  const { error, data } = validateMail(req.body);
  if (error) return res.status(400).json({ message: error });

  const { failures, previewUrl } = await deliver(data);
  const total = data.recipients.length;
  const accepted = total - failures.length;
  const status = failures.length === 0 ? 'Success' : accepted === 0 ? 'Failed' : 'Partial';
  const errorMessage = failures.map((f) => `${f.email}: ${f.reason}`).join('\n').slice(0, 5000);

  let message = `The mail server accepted ${accepted} of ${total} message(s).`;
  if (status === 'Failed') message = 'Sending failed. The mail server accepted none of the messages.';

  // The mail has already gone out, so a database problem must not look like a send failure.
  let historySaved = true;
  try {
    await EmailHistory.create({ ...data, status, errorMessage });
  } catch (dbError) {
    historySaved = false;
    console.error(`Could not save email history: ${dbError.message}`);
    message += ' This attempt could not be saved to history. Do not resend accepted messages.';
  }

  res.status(status === 'Failed' ? 502 : 200).json({
    message,
    status,
    accepted,
    failed: failures,
    historySaved,
    previewUrl,
  });
}

export async function getHistory(req, res) {
  const history = await EmailHistory.find().sort({ timestamp: -1 }).limit(100).lean();
  res.json({ history });
}
