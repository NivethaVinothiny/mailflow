import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { seedAdmin } from '../utils/seedAdmin.js';

try {
  if (!process.env.MONGO_URI) throw new Error('Set MONGO_URI in server/.env');
  await connectDB(process.env.MONGO_URI);
  const result = await seedAdmin();
  if (result === 'seeded') console.log('Seeded admin account.');
  if (result === 'exists') console.log('Admin already exists.');
} catch {
  console.error('Could not seed admin: operation failed');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
