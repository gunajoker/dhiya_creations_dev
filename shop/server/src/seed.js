// Usage:  npm run seed            -> creates the admin account (from .env) only
//         npm run seed -- --demo  -> also adds sample categories and products (with pictures)
//         npm run seed -- --demo-images -> only gives the sample products their pictures (if they have none yet)
//         npm run seed -- --demo-banners -> adds the sample homepage slides after any banners you already have
//         npm run seed -- --demo-catalog -> adds the big sample catalogue (about 130 products with brands, colours,
//                                           discounts and ratings; see seed-catalog.js). Also part of --demo.
import 'dotenv/config';
import mongoose from 'mongoose';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureAdmin, ensureMenuFlags } from './bootstrap.js';
import { uploadDir } from './middleware/upload.js';
import { Category } from './models/Category.js';
import { Product } from './models/Product.js';
import { Banner } from './models/Banner.js';
import { seedDemoCatalog, backfillOriginalDemoProducts } from './seed-catalog.js';

if (!process.env.MONGO_URI) {
  console.error('MONGO_URI is not set. Put your MongoDB connection string in server/.env (see .env.example).');
  process.exit(1);
}
await mongoose.connect(process.env.MONGO_URI);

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

// Sample homepage slides (1920x600 images in src/seed-assets). A slide whose title already exists is skipped, so
// running this twice - or after you made your own banners - never duplicates or changes anything of yours.
const demoBanners = [
  { title: 'Cash on delivery on every order', subtitle: 'Pay when it arrives at your door', file: 'banner-cod', category: null },
  { title: 'Fresh groceries, everyday prices', subtitle: 'Rice, tea, olive oil and more', file: 'banner-groceries', category: 'Groceries' },
  { title: 'New in electronics', subtitle: 'Speakers, mice, cables and more', file: 'banner-electronics', category: 'Electronics' },
];
async function applyDemoBanners() {
  let order = ((await Banner.findOne().sort('-sortOrder').lean())?.sortOrder ?? -1) + 1;
  let n = 0;
  for (const b of demoBanners) {
    if (await Banner.exists({ title: b.title })) continue;
    const file = `demo-${b.file}.png`;
    fs.copyFileSync(path.join(assetsDir, `${b.file}.png`), path.join(uploadDir, file));
    const cat = b.category && (await Category.findOne({ name: b.category }).lean());
    await Banner.create({ title: b.title, subtitle: b.subtitle, image: `/uploads/${file}`, linkUrl: cat ? `/?category=${cat._id}` : '', sortOrder: order++ });
    n += 1;
  }
  console.log(`Sample banners added: ${n}`);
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
if (seedDemo || process.argv.includes('--demo-banners')) await applyDemoBanners();
// The big catalogue skips every product name that already exists, so it is safe on a shop that is in use.
if (seedDemo || process.argv.includes('--demo-catalog')) {
  await backfillOriginalDemoProducts();
  await seedDemoCatalog();
}

await mongoose.disconnect();
