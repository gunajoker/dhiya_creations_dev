import bcrypt from 'bcryptjs';
import { User } from './models/User.js';
import { Category } from './models/Category.js';
import { MAX_MENU_CATEGORIES } from './config/storeConfig.js';

// Creates the first admin account from ADMIN_EMAIL / ADMIN_PASSWORD if it doesn't exist yet.
// An existing account is never modified here (so a changed password isn't reset on restart).
export async function ensureAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return null;
  if (await User.exists({ email })) return null;
  await User.create({ name: 'Admin', email, passwordHash: await bcrypt.hash(password, 10), role: 'admin' });
  console.log(`Created admin account: ${email}`);
  return email;
}

// Categories created before the top-menu setting existed have no showInMenu value. Give them one so the
// menu doesn't go blank: the first MAX_MENU_CATEGORIES (by name) go in, the rest stay out. Safe to run on
// every start - it only touches categories that have no value yet.
export async function ensureMenuFlags() {
  const legacy = await Category.find({ showInMenu: { $exists: false } }).sort('name').select('_id').lean();
  if (!legacy.length) return 0;
  let room = Math.max(0, MAX_MENU_CATEGORIES - (await Category.countDocuments({ showInMenu: true })));
  for (const { _id } of legacy) {
    await Category.updateOne({ _id }, { showInMenu: room > 0 });
    room -= 1;
  }
  console.log(`Set the top-menu flag on ${legacy.length} existing categories`);
  return legacy.length;
}
