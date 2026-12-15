// Creates the admin account, or resets its password if the email already exists.
import 'dotenv/config';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import Admin from '../models/Admin.js';
import { isValidEmail } from '../utils/validation.js';

const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || '';

try {
  if (!process.env.MONGO_URI) throw new Error('Set MONGO_URI in server/.env');
  if (!isValidEmail(email)) throw new Error('Set a valid ADMIN_EMAIL in server/.env');
  // bcrypt only reads the first 72 bytes of a password.
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    throw new Error('ADMIN_PASSWORD must be 8 to 72 characters');
  }

  await connectDB(process.env.MONGO_URI);
  const passwordHash = await bcrypt.hash(password, 12);
  await Admin.findOneAndUpdate({ email }, { email, passwordHash }, { upsert: true, runValidators: true });
  console.log(`Admin account ready: ${email}`);
} catch (error) {
  console.error(`Could not create admin: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
