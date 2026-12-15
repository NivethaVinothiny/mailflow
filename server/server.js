import 'dotenv/config';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { checkEnv } from './config/env.js';

try {
  checkEnv();
  await connectDB(process.env.MONGO_URI);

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
