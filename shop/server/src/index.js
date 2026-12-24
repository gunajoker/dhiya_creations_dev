import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { ensureAdmin, ensureMenuFlags } from './bootstrap.js';

const { MONGO_URI = 'mongodb://127.0.0.1:27017/shop', PORT = 5000, NODE_ENV } = process.env;

if (NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.startsWith('change-me'))) {
  console.error('Refusing to start: set a strong JWT_SECRET in production.');
  process.exit(1);
}

try {
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
} catch (err) {
  console.error(`Could not connect to MongoDB at ${MONGO_URI}\n  ${err.message}`);
  console.error('Start MongoDB first (e.g. "docker compose up -d" in the shop folder) or fix MONGO_URI in server/.env');
  process.exit(1);
}
console.log('MongoDB connected');

await ensureAdmin();
await ensureMenuFlags();
createApp().listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
