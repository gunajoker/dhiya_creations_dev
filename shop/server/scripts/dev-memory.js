// Starts the API against a local MongoDB that needs no installation (mongodb-memory-server).
// Despite the name, the data is KEPT between restarts in server/.devdata (delete that folder to start
// from scratch). Demo products are added only the first time, when the database is empty.
// For a real database (Atlas, Docker, a server) use a real MONGO_URI instead: npm run dev.
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';

// DEV_DB_PATH lets you point at another folder (e.g. a throwaway copy for testing).
const dbPath = process.env.DEV_DB_PATH || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.devdata');
fs.mkdirSync(dbPath, { recursive: true });

const mongod = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger' } });
process.env.MONGO_URI = mongod.getUri('shop');
console.log(`Using the local dev database in ${dbPath}\n  (data is kept between restarts; delete that folder to start fresh)`);

process.argv.push('--demo-if-empty');
await import('../src/seed.js'); // creates the admin (if missing) + demo products (first run only)
await import('../src/index.js'); // starts the API

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { await mongod.stop(); process.exit(0); });
