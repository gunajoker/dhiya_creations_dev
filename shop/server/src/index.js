import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { ensureAdmin, ensureMenuFlags } from './bootstrap.js';

const { MONGO_URI, PORT = 5000, NODE_ENV } = process.env;

if (!MONGO_URI) {
  console.error('MONGO_URI is not set. Put your MongoDB connection string in server/.env (see .env.example).');
  process.exit(1);
}

if (NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.startsWith('change-me'))) {
  console.error('Refusing to start: set a strong JWT_SECRET in production.');
  process.exit(1);
}

try {
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
} catch (err) {
  // The connection string holds the password, so it is never printed.
  console.error(`Could not connect to MongoDB\n  ${err.message}`);
  console.error('Check MONGO_URI in server/.env (user, password, cluster name) and that this computer is allowed in the database network access list.');
  process.exit(1);
}
console.log('MongoDB connected');

await ensureAdmin();
await ensureMenuFlags();
createApp().listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
