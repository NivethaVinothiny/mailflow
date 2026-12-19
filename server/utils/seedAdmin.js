import bcrypt from 'bcrypt';
import Admin from '../models/Admin.js';
import { isValidEmail } from './validation.js';

export async function seedAdmin() {
  const email = (process.env.SEED_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || '';

  if (!email || !password) {
    console.warn('Admin seeding skipped: SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set.');
    return 'skipped';
  }
  if (!isValidEmail(email) || password.length < 8 || Buffer.byteLength(password) > 72) {
    console.warn('Admin seeding skipped: invalid SEED_ADMIN_EMAIL or SEED_ADMIN_PASSWORD.');
    return 'skipped';
  }

  if (await Admin.exists({ email })) return 'exists';

  const passwordHash = await bcrypt.hash(password, 12);
  await Admin.create({ email, passwordHash });
  return 'seeded';
}
