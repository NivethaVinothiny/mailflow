import 'dotenv/config';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { checkEnv, getAllowedOrigins } from './config/env.js';
import { seedAdmin } from './utils/seedAdmin.js';

try {
  checkEnv();
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM) {
    console.warn('RESEND_API_KEY or RESEND_FROM is not set: sending email will fail until both are configured.');
  }
  console.log(`Allowed browser origins: ${getAllowedOrigins().join(', ')}`);
  await connectDB(process.env.MONGO_URI);
  if (process.env.SEED_ADMIN_EMAIL && process.env.SEED_ADMIN_PASSWORD) {
    const seedResult = await seedAdmin();
    if (seedResult === 'seeded') console.log(`Seeded admin account: ${process.env.SEED_ADMIN_EMAIL.trim().toLowerCase()}`);
    if (seedResult === 'exists') console.log('Admin already exists.');
  }

  const port = Number(process.env.PORT) || 5050;
  createApp().listen(port, (error) => {
    if (error) {
      console.error(`Could not start the server: ${error.message}`);
      process.exit(1);
    }
    console.log(`MailFlow API running on http://localhost:${port}`);
  });
} catch (error) {
  console.error(`Startup failed: ${error.message}`);
  process.exit(1);
}
