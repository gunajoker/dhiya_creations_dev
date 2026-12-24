// Usage:  npm run seed            -> creates the admin account (from .env) only
//         npm run seed -- --demo  -> also adds sample categories and products (with pictures)
//         npm run seed -- --demo-images -> only gives the sample products their pictures (if they have none yet)
import 'dotenv/config';
import mongoose from 'mongoose';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureAdmin, ensureMenuFlags } from './bootstrap.js';
import { uploadDir } from './middleware/upload.js';
import { Category } from './models/Category.js';
import { Product } from './models/Product.js';

await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/shop');

// Sample product pictures live in src/seed-assets. They are copied into the uploads folder and only set on
// products that have no picture yet, so a picture you chose yourself is never replaced.
const assetsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'seed-assets');
const demoImages = {
  'Basmati Rice 5kg': 'basmati-rice',
  'Olive Oil 1L': 'olive-oil',
  'Green Tea (100 bags)': 'green-tea',
  'Wireless Mouse': 'wireless-mouse',
  'USB-C Cable 1m': 'usb-c-cable',
  'Bluetooth Speaker': 'bluetooth-speaker',
  'Cotton T-Shirt': 'cotton-t-shirt',
  'Canvas Backpack': 'canvas-backpack',
};
async function applyDemoImages() {
  let n = 0;
  for (const [name, slug] of Object.entries(demoImages)) {
    const file = `demo-${slug}.png`;
    fs.copyFileSync(path.join(assetsDir, `${slug}.png`), path.join(uploadDir, file));
    const r = await Product.updateMany({ name, $or: [{ image: '' }, { image: { $exists: false } }] }, { image: `/uploads/${file}` });
    n += r.modifiedCount;
  }
  console.log(`Sample pictures set on ${n} products`);
}

const created = await ensureAdmin();
console.log(created ? `Admin created: ${created}` : 'Admin already exists (or ADMIN_EMAIL/ADMIN_PASSWORD not set)');

// --demo-if-empty: add the samples only on a brand-new database, so products you delete never come back.
const onlyIfEmpty = process.argv.includes('--demo-if-empty');
const dbIsEmpty = onlyIfEmpty ? (await Category.countDocuments()) === 0 && (await Product.countDocuments()) === 0 : true;

const seedDemo = (process.argv.includes('--demo') || onlyIfEmpty) && dbIsEmpty;
if (seedDemo) {
  const demo = {
    Groceries: [
      ['Basmati Rice 5kg', 549, 40, 'Long-grain aged basmati rice.'],
      ['Olive Oil 1L', 899, 25, 'Cold-pressed extra virgin olive oil.'],
      ['Green Tea (100 bags)', 249, 60, 'Refreshing everyday green tea.'],
    ],
    Electronics: [
      ['Wireless Mouse', 699, 30, '2.4 GHz wireless mouse with USB receiver.'],
      ['USB-C Cable 1m', 199, 100, 'Fast-charging braided cable.'],
      ['Bluetooth Speaker', 1799, 15, 'Portable speaker with 10 hours of playtime.'],
    ],
    Fashion: [
      ['Cotton T-Shirt', 499, 50, 'Soft 100% cotton crew-neck tee.'],
      ['Canvas Backpack', 1299, 20, 'Everyday backpack with laptop sleeve.'],
    ],
  };
  for (const [catName, products] of Object.entries(demo)) {
    const cat = await Category.findOneAndUpdate({ name: catName }, { name: catName, $setOnInsert: { showInMenu: true } }, { upsert: true, returnDocument: 'after' });
    for (const [name, price, stock, description] of products) {
      const exists = await Product.exists({ name, category: cat._id });
      if (!exists) await Product.create({ name, price, stock, description, category: cat._id });
    }
  }
  console.log('Demo categories and products added');
}

await ensureMenuFlags();
if (seedDemo || process.argv.includes('--demo-images')) await applyDemoImages();

await mongoose.disconnect();
