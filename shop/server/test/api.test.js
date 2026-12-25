// End-to-end API test against an in-memory MongoDB.  Run: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'shop-uploads-'));
process.env.ADMIN_EMAIL = 'admin@test.local';
process.env.ADMIN_PASSWORD = 'Admin@12345';

const { default: mongoose } = await import('mongoose');
const { MongoMemoryServer } = await import('mongodb-memory-server');
const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { ensureAdmin } = await import('../src/bootstrap.js');

let mongod, api, adminToken, userToken, otherToken, category, product;

const auth = (t) => ({ Authorization: `Bearer ${t}` });
const address = { fullName: 'Asha', phone: '9876543210', line1: '12 Main St', city: 'Chennai', state: 'TN', postalCode: '600001' };

before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await ensureAdmin();
  api = request(createApp());
});

after(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

test('register, login and role protection', async () => {
  let r = await api.post('/api/auth/register').send({ name: 'Asha', email: 'asha@test.local', password: 'secret1' });
  assert.equal(r.status, 201);
  userToken = r.body.token;
  assert.equal(r.body.user.role, 'user');

  // role can't be self-assigned
  r = await api.post('/api/auth/register').send({ name: 'Eve', email: 'eve@test.local', password: 'secret1', role: 'admin' });
  assert.equal(r.body.user.role, 'user');
  otherToken = r.body.token;

  r = await api.post('/api/auth/register').send({ name: 'Asha', email: 'ASHA@test.local', password: 'secret1' });
  assert.equal(r.status, 409);
  r = await api.post('/api/auth/register').send({ name: 'x', email: 'bad', password: 'secret1' });
  assert.equal(r.status, 400);
  r = await api.post('/api/auth/login').send({ email: 'asha@test.local', password: 'wrong' });
  assert.equal(r.status, 401);

  r = await api.post('/api/auth/login').send({ email: 'admin@test.local', password: 'Admin@12345' });
  assert.equal(r.status, 200);
  assert.equal(r.body.user.role, 'admin');
  adminToken = r.body.token;

  assert.equal((await api.get('/api/auth/me')).status, 401);
  assert.equal((await api.get('/api/admin/stats').set(auth(userToken))).status, 403);
  assert.equal((await api.get('/api/admin/stats').set(auth(adminToken))).status, 200);
});

test('admin manages categories and products; shoppers only read', async () => {
  assert.equal((await api.post('/api/categories').set(auth(userToken)).send({ name: 'Nope' })).status, 403);
  let r = await api.post('/api/categories').set(auth(adminToken)).send({ name: 'Groceries' });
  assert.equal(r.status, 201);
  category = r.body;

  // product with an uploaded image (multipart)
  r = await api
    .post('/api/products')
    .set(auth(adminToken))
    .field('name', 'Basmati Rice')
    .field('price', '100')
    .field('stock', '10')
    .field('category', category._id)
    .field('description', 'Long grain')
    .field('attributes', JSON.stringify({ weight: '5kg' }))
    .attach('imageFile', Buffer.from('fakeimage'), { filename: 'a.png', contentType: 'image/png' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  product = r.body;
  assert.match(product.image, /^\/uploads\/[0-9a-f]+\.png$/);
  assert.equal(product.attributes.weight, '5kg');
  assert.equal((await api.get(product.image)).status, 200);

  // non-image upload rejected
  r = await api.post('/api/products').set(auth(adminToken)).field('name', 'x').field('price', '1').field('category', category._id)
    .attach('imageFile', Buffer.from('<script>'), { filename: 'a.html', contentType: 'text/html' });
  assert.equal(r.status, 400);

  assert.equal((await api.post('/api/products').set(auth(userToken)).send({ name: 'x', price: 1, category: category._id })).status, 403);
  assert.equal((await api.post('/api/products').set(auth(adminToken)).send({ name: 'x', price: -5, category: category._id })).status, 400);

  await api.post('/api/products').set(auth(adminToken)).send({ name: 'Hidden Item', price: 5, stock: 1, category: category._id, active: false });
  await api.post('/api/products').set(auth(adminToken)).send({ name: 'Green Tea', price: 50, stock: 3, category: category._id });

  r = await api.get('/api/products');
  assert.equal(r.body.total, 2); // hidden one not shown
  r = await api.get('/api/products?search=tea');
  assert.deepEqual(r.body.items.map((p) => p.name), ['Green Tea']);
  r = await api.get('/api/products?search=.*'); // regex chars are escaped
  assert.equal(r.body.total, 0);
  r = await api.get(`/api/products?category=${category._id}`);
  assert.equal(r.body.total, 2);
  r = await api.get('/api/products?all=1').set(auth(adminToken));
  assert.equal(r.body.total, 3);
  r = await api.get('/api/products?all=1').set(auth(userToken));
  assert.equal(r.body.total, 2); // ?all is ignored for non-admins

  r = await api.put(`/api/products/${product._id}`).set(auth(adminToken)).send({ price: 120 });
  assert.equal(r.body.price, 120);
  assert.equal(r.body.name, 'Basmati Rice'); // partial update keeps other fields
  assert.equal((await api.delete(`/api/categories/${category._id}`).set(auth(adminToken))).status, 409);
});

test('cart is saved per user and survives re-login', async () => {
  let r = await api.put('/api/cart').set(auth(userToken)).send({
    items: [{ productId: product._id, qty: 2 }, { productId: product._id, qty: 1 }, { productId: 'junk', qty: 1 }],
  });
  assert.equal(r.status, 200);
  assert.equal(r.body.items.length, 1);
  assert.equal(r.body.items[0].qty, 3); // duplicates merged, junk skipped

  r = await api.post('/api/auth/login').send({ email: 'asha@test.local', password: 'secret1' });
  r = await api.get('/api/cart').set(auth(r.body.token));
  assert.equal(r.body.items[0].product.name, 'Basmati Rice');
  assert.equal((await api.get('/api/cart').set(auth(otherToken))).body.items.length, 0);
  assert.equal((await api.get('/api/cart')).status, 401);
});

test('saved addresses', async () => {
  let r = await api.post('/api/addresses').set(auth(userToken)).send({ ...address, phone: 'abc' });
  assert.equal(r.status, 400);
  r = await api.post('/api/addresses').set(auth(userToken)).send(address);
  assert.equal(r.status, 201);
  assert.equal(r.body[0].isDefault, true);
  r = await api.post('/api/addresses').set(auth(userToken)).send({ ...address, label: 'Work', isDefault: true });
  assert.equal(r.body.filter((a) => a.isDefault).length, 1);
  assert.equal(r.body.find((a) => a.isDefault).label, 'Work');
  r = await api.delete(`/api/addresses/${r.body.find((a) => a.isDefault)._id}`).set(auth(userToken));
  assert.equal(r.body.length, 1);
  assert.equal(r.body[0].isDefault, true); // another becomes default
});

test('place order: server prices, stock, cart cleanup, COD', async () => {
  const addrId = (await api.get('/api/addresses').set(auth(userToken))).body[0]._id;
  const tea = (await api.get('/api/products?search=tea')).body.items[0];
  await api.put('/api/cart').set(auth(userToken)).send({ items: [{ productId: product._id, qty: 3 }, { productId: tea._id, qty: 1 }] });

  assert.equal((await api.post('/api/orders').set(auth(userToken)).send({ items: [], addressId: addrId })).status, 400);
  assert.equal((await api.post('/api/orders').set(auth(userToken)).send({ items: [{ productId: product._id, qty: 2 }] })).status, 400); // no address
  assert.equal((await api.post('/api/orders').set(auth(userToken)).send({ items: [{ productId: product._id, qty: 11 }], addressId: addrId })).status, 409); // over stock
  assert.equal((await api.post('/api/orders').set(auth(userToken)).send({ items: [{ productId: product._id, qty: 0 }], addressId: addrId })).status, 400);
  assert.equal((await api.post('/api/orders').send({ items: [{ productId: product._id, qty: 1 }], addressId: addrId })).status, 401);

  // client tries to cheat on price / payment method: ignored
  const r = await api.post('/api/orders').set(auth(userToken)).send({
    items: [{ productId: product._id, qty: 3, price: 1 }], addressId: addrId, paymentMethod: 'CARD', total: 1,
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.total, 360); // 3 x 120 (price edited earlier), fee 0
  assert.equal(r.body.paymentMethod, 'COD');
  assert.equal(r.body.status, 'placed');
  assert.equal(r.body.items[0].name, 'Basmati Rice');

  // stock reduced; only ordered item removed from cart (multi-select)
  assert.equal((await api.get(`/api/products/${product._id}`)).body.stock, 7);
  const cart = (await api.get('/api/cart').set(auth(userToken))).body.items;
  assert.deepEqual(cart.map((c) => c.product.name), ['Green Tea']);
});

test('cancel until out for delivery; stock is returned', async () => {
  const addrId = (await api.get('/api/addresses').set(auth(userToken))).body[0]._id;
  const place = (qty) => api.post('/api/orders').set(auth(userToken)).send({ items: [{ productId: product._id, qty }], addressId: addrId });

  let order = (await place(2)).body;
  assert.equal((await api.get(`/api/products/${product._id}`)).body.stock, 5);

  // somebody else can't see or cancel it
  assert.equal((await api.get(`/api/orders/${order._id}`).set(auth(otherToken))).status, 404);
  assert.equal((await api.post(`/api/orders/${order._id}/cancel`).set(auth(otherToken))).status, 404);

  let r = await api.post(`/api/orders/${order._id}/cancel`).set(auth(userToken));
  assert.equal(r.status, 200);
  assert.equal(r.body.status, 'cancelled');
  assert.equal((await api.get(`/api/products/${product._id}`)).body.stock, 7);
  // double cancel must not restock twice
  assert.equal((await api.post(`/api/orders/${order._id}/cancel`).set(auth(userToken))).status, 409);
  assert.equal((await api.get(`/api/products/${product._id}`)).body.stock, 7);

  // admin moves a new order along; customer can cancel up to "packed" but not once out for delivery
  order = (await place(1)).body;
  const setStatus = (id, status) => api.patch(`/api/orders/${id}/status`).set(auth(adminToken)).send({ status });
  assert.equal((await api.patch(`/api/orders/${order._id}/status`).set(auth(userToken)).send({ status: 'packed' })).status, 403);
  assert.equal((await setStatus(order._id, 'packed')).body.status, 'packed');
  assert.equal((await setStatus(order._id, 'placed')).status, 409); // can't go backwards
  r = await setStatus(order._id, 'out_for_delivery');
  assert.equal(r.body.canCancel, false);
  r = await api.post(`/api/orders/${order._id}/cancel`).set(auth(userToken));
  assert.equal(r.status, 409);
  assert.match(r.body.message, /out for delivery/);
  assert.equal((await setStatus(order._id, 'cancelled')).status, 409);
  assert.equal((await setStatus(order._id, 'delivered')).body.status, 'delivered');
  assert.equal((await setStatus(order._id, 'packed')).status, 409);
});

test('last unit can only be bought once (no overselling)', async () => {
  const addrId = (await api.get('/api/addresses').set(auth(userToken))).body[0]._id;
  const p = (await api.post('/api/products').set(auth(adminToken)).send({ name: 'Last One', price: 10, stock: 1, category: category._id })).body;
  const buy = () => api.post('/api/orders').set(auth(userToken)).send({ items: [{ productId: p._id, qty: 1 }], addressId: addrId });
  const results = await Promise.all([buy(), buy(), buy()]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409]);
  assert.equal((await api.get(`/api/products/${p._id}`)).body.stock, 0);
});

test('order lists, admin listing, stats and settings', async () => {
  let r = await api.get('/api/orders/mine').set(auth(userToken));
  assert.ok(r.body.length >= 4);
  assert.equal((await api.get('/api/orders/mine').set(auth(otherToken))).body.length, 0);

  assert.equal((await api.get('/api/orders/admin/all').set(auth(userToken))).status, 403);
  r = await api.get('/api/orders/admin/all?status=delivered').set(auth(adminToken));
  assert.equal(r.body.total, 1);
  assert.equal(r.body.items[0].user.email, 'asha@test.local');

  r = await api.get('/api/admin/stats').set(auth(adminToken));
  assert.equal(r.body.revenue, 120); // only the delivered order counts

  // settings: public read, admin write, delivery fee flows into orders
  assert.equal((await api.get('/api/settings')).body.storeName, 'My Store');
  assert.equal((await api.put('/api/settings').set(auth(userToken)).send({ storeName: 'Hack' })).status, 403);
  assert.equal((await api.put('/api/settings').set(auth(adminToken)).send({ primaryColor: 'red' })).status, 400);
  r = await api.put('/api/settings').set(auth(adminToken)).send({ storeName: 'Dhiya Creations', deliveryFee: 40 });
  assert.equal(r.body.storeName, 'Dhiya Creations');
  assert.equal(r.body.currencySymbol, '₹');

  const addrId = (await api.get('/api/addresses').set(auth(userToken))).body[0]._id;
  const tea = (await api.get('/api/products?search=tea')).body.items[0];
  r = await api.post('/api/orders').set(auth(userToken)).send({ items: [{ productId: tea._id, qty: 1 }], addressId: addrId });
  assert.equal(r.body.total, 90); // 50 + 40 delivery
});

test('one-off address at checkout can be saved for next time', async () => {
  const tea = (await api.get('/api/products?search=tea')).body.items[0];
  const r = await api.post('/api/orders').set(auth(otherToken)).send({ items: [{ productId: tea._id, qty: 1 }], address, saveAddress: true });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.address.city, 'Chennai');
  assert.equal((await api.get('/api/addresses').set(auth(otherToken))).body.length, 1);
});

test('homepage banners: admin manages, public sees only active, links are validated', async () => {
  assert.deepEqual((await api.get('/api/banners')).body, []);

  // permissions
  assert.equal((await api.post('/api/banners').set(auth(userToken)).field('image', 'https://x.test/a.jpg')).status, 403);
  assert.equal((await api.get('/api/banners/admin').set(auth(userToken))).status, 403);
  assert.equal((await api.get('/api/banners/admin')).status, 401);

  // an image is required; bad links / image URLs are rejected
  assert.equal((await api.post('/api/banners').set(auth(adminToken)).field('title', 'No image')).status, 400);
  let r = await api.post('/api/banners').set(auth(adminToken)).field('image', 'https://x.test/a.jpg').field('linkUrl', 'javascript:alert(1)');
  assert.equal(r.status, 400);
  r = await api.post('/api/banners').set(auth(adminToken)).field('image', 'javascript:alert(1)');
  assert.equal(r.status, 400);
  r = await api.post('/api/banners').set(auth(adminToken)).field('image', 'https://x.test/a.jpg').field('linkUrl', '//evil.test');
  assert.equal(r.status, 400);

  // create: one with an uploaded file (second in order), one with a URL (first), one hidden
  r = await api.post('/api/banners').set(auth(adminToken)).field('title', 'Sale').field('sortOrder', '2').field('linkUrl', '/')
    .attach('imageFile', Buffer.from('fakeimage'), { filename: 'b.png', contentType: 'image/png' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const sale = r.body;
  assert.match(sale.image, /^\/uploads\/[0-9a-f]+\.png$/);
  const file = path.join(process.env.UPLOAD_DIR, path.basename(sale.image));
  assert.ok(fs.existsSync(file));

  r = await api.post('/api/banners').set(auth(adminToken)).field('title', 'New arrivals').field('sortOrder', '1')
    .field('image', 'https://x.test/a.jpg').field('linkUrl', 'https://x.test/shop');
  assert.equal(r.status, 201);
  r = await api.post('/api/banners').set(auth(adminToken)).field('title', 'Hidden').field('image', 'https://x.test/h.jpg').field('active', 'false');
  const hidden = r.body;

  r = await api.get('/api/banners');
  assert.deepEqual(r.body.map((b) => b.title), ['New arrivals', 'Sale']); // active only, by sortOrder
  r = await api.get('/api/banners/admin').set(auth(adminToken));
  assert.equal(r.body.length, 3);

  // edit: partial update keeps the rest; show the hidden one; replacing the file deletes the old file
  r = await api.put(`/api/banners/${hidden._id}`).set(auth(adminToken)).field('active', 'true').field('sortOrder', '0');
  assert.equal(r.body.active, true);
  assert.equal(r.body.title, 'Hidden');
  assert.equal((await api.get('/api/banners')).body[0].title, 'Hidden');
  r = await api.put(`/api/banners/${sale._id}`).set(auth(adminToken))
    .attach('imageFile', Buffer.from('newimage'), { filename: 'c.png', contentType: 'image/png' });
  assert.equal(r.status, 200);
  assert.notEqual(r.body.image, sale.image);
  assert.ok(!fs.existsSync(file), 'old uploaded image should be removed');
  assert.equal((await api.put(`/api/banners/${sale._id}`).set(auth(adminToken)).field('linkUrl', 'ftp://x')).status, 400);
  assert.equal((await api.put('/api/banners/notanid').set(auth(adminToken)).field('title', 'x')).status, 404);

  // delete removes the record and its file
  const newFile = path.join(process.env.UPLOAD_DIR, path.basename(r.body.image));
  assert.equal((await api.delete(`/api/banners/${sale._id}`).set(auth(userToken))).status, 403);
  assert.equal((await api.delete(`/api/banners/${sale._id}`).set(auth(adminToken))).status, 200);
  assert.ok(!fs.existsSync(newFile));
  assert.equal((await api.delete(`/api/banners/${sale._id}`).set(auth(adminToken))).status, 404);
  assert.equal((await api.get('/api/banners')).body.length, 2);
});

test('banner slide time setting is validated', async () => {
  assert.equal((await api.get('/api/settings')).body.bannerIntervalSeconds, 5);
  assert.equal((await api.put('/api/settings').set(auth(adminToken)).send({ bannerIntervalSeconds: 1 })).status, 400);
  assert.equal((await api.put('/api/settings').set(auth(adminToken)).send({ bannerIntervalSeconds: 99 })).status, 400);
  const r = await api.put('/api/settings').set(auth(adminToken)).send({ bannerIntervalSeconds: 8 });
  assert.equal(r.body.bannerIntervalSeconds, 8);
  assert.equal((await api.get('/api/settings')).body.bannerIntervalSeconds, 8);
});

test('homepage sections: products grouped by category, empty and hidden ones left out', async () => {
  // fresh categories so earlier tests' data doesn't matter
  const mk = async (name) => (await api.post('/api/categories').set(auth(adminToken)).send({ name })).body;
  const books = await mk('Books (home test)');
  const empty = await mk('Empty (home test)');
  const hiddenOnly = await mk('HiddenOnly (home test)');
  const add = (name, cat, extra = {}) =>
    api.post('/api/products').set(auth(adminToken)).send({ name, price: 10, stock: 5, category: cat._id, ...extra });
  for (const n of ['Book A', 'Book B', 'Book C']) await add(n, books);
  await add('Secret', hiddenOnly, { active: false });

  let r = await api.get('/api/products/home?perCategory=2');
  assert.equal(r.status, 200);
  const names = r.body.map((s) => s.category.name);
  assert.ok(names.includes('Books (home test)'));
  assert.ok(!names.includes('Empty (home test)'), 'categories with no products are not shown');
  assert.ok(!names.includes('HiddenOnly (home test)'), 'categories with only hidden products are not shown');
  const section = r.body.find((s) => s.category.name === 'Books (home test)');
  assert.equal(section.items.length, 2); // limited by perCategory
  assert.equal(section.total, 3); // but the real count is reported for "View all"
  assert.equal(section.items[0].category.name, 'Books (home test)'); // card needs the category name
  assert.deepEqual(names, [...names].sort()); // sections come in category-name order

  // limits are clamped, junk falls back to the default
  r = await api.get('/api/products/home?perCategory=abc');
  assert.equal(r.status, 200);
  assert.equal((await api.get('/api/products/home?perCategory=999')).status, 200);
  assert.ok(empty._id); // created fine
});

test('only 5 categories can be in the top menu', async () => {
  const put = (id, body, token = adminToken) => api.put(`/api/categories/${id}`).set(auth(token)).send(body);
  const list = async () => (await api.get('/api/categories')).body;

  // start clean: nothing in the menu
  for (const c of await list()) if (c.showInMenu) assert.equal((await put(c._id, { showInMenu: false })).status, 200);

  // new categories join the menu while there is room, then stay out
  const made = [];
  for (let i = 1; i <= 7; i++) made.push((await api.post('/api/categories').set(auth(adminToken)).send({ name: `Menu test ${i}` })).body);
  assert.deepEqual(made.map((c) => c.showInMenu), [true, true, true, true, true, false, false]);
  assert.equal((await list()).filter((c) => c.showInMenu).length, 5);

  // a 6th cannot be switched on, whether it is new or existing
  let r = await put(made[5]._id, { showInMenu: true });
  assert.equal(r.status, 409);
  assert.match(r.body.message, /Only 5 categories/);
  r = await api.post('/api/categories').set(auth(adminToken)).send({ name: 'Menu test 8', showInMenu: true });
  assert.equal(r.status, 409);
  assert.equal((await list()).filter((c) => c.showInMenu).length, 5);

  // renaming a category that is already in the menu is fine, and doesn't change its flag
  r = await put(made[0]._id, { name: 'Menu test 1 renamed' });
  assert.equal(r.status, 200);
  assert.equal(r.body.showInMenu, true);
  // ticking one that is already on is not "a 6th"
  assert.equal((await put(made[0]._id, { showInMenu: true })).status, 200);

  // free a slot, then the next one fits
  assert.equal((await put(made[1]._id, { showInMenu: false })).status, 200);
  assert.equal((await put(made[5]._id, { showInMenu: true })).status, 200);
  assert.equal((await list()).filter((c) => c.showInMenu).length, 5);

  // bad input / permissions
  assert.equal((await put(made[6]._id, { showInMenu: 'yes' })).status, 400);
  assert.equal((await put(made[6]._id, {})).status, 400);
  assert.equal((await put(made[6]._id, { showInMenu: true }, userToken)).status, 403);
});

// ---- delivery preference, order filters + Excel export ----
const { default: ExcelJS } = await import('exceljs');
const pad = (n) => String(n).padStart(2, '0');
const dayFromNow = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const binary = (res, cb) => { res.buffer(true).parse((r, done) => { const c = []; r.on('data', (x) => c.push(x)); r.on('end', () => done(null, Buffer.concat(c))); }); return res; };
const readSheet = async (buf) => { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf); return wb; };

test('checkout: optional delivery day + time slot are validated and saved', async () => {
  const s = (await api.get('/api/settings')).body;
  assert.ok(s.deliverySlots.length >= 2 && s.maxDeliveryDays >= 1, 'settings expose the slots and the booking window');
  const addrId = (await api.get('/api/addresses').set(auth(userToken))).body[0]._id;
  const place = (extra) => api.post('/api/orders').set(auth(userToken)).send({ items: [{ productId: product._id, qty: 1 }], addressId: addrId, ...extra });
  const stockBefore = (await api.get(`/api/products/${product._id}`)).body.stock;

  for (const bad of [
    { deliveryDate: dayFromNow(0) }, // today is too soon
    { deliveryDate: dayFromNow(-3) },
    { deliveryDate: dayFromNow(s.maxDeliveryDays + 1) },
    { deliveryDate: '2026-02-31' },
    { deliveryDate: 'tomorrow' },
    { deliverySlot: 'midnight' },
  ]) assert.equal((await place(bad)).status, 400, JSON.stringify(bad));
  assert.equal((await api.get(`/api/products/${product._id}`)).body.stock, stockBefore, 'a rejected order takes no stock');

  let r = await place({});
  assert.equal(r.status, 201);
  assert.equal(r.body.deliveryDate, ''); // preference is optional
  r = await place({ deliveryDate: dayFromNow(2), deliverySlot: s.deliverySlots[1].id });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.deliveryDate, dayFromNow(2));
  assert.equal(r.body.deliverySlot, s.deliverySlots[1].id);
  assert.equal((await place({ deliveryDate: dayFromNow(s.maxDeliveryDays) })).status, 201); // last allowed day
  const mine = (await api.get('/api/orders/mine').set(auth(userToken))).body;
  assert.ok(mine.some((o) => o.deliveryDate === dayFromNow(2)));
});

test('admin orders: date filters and Excel export', async () => {
  const list = (q) => api.get(`/api/orders/admin/all?${q}`).set(auth(adminToken));
  const all = (await list('limit=100')).body;
  assert.ok(all.total >= 3);

  assert.equal((await list(`from=${dayFromNow(0)}&to=${dayFromNow(0)}`)).body.total, all.total, 'today..today includes orders placed today');
  assert.equal((await list(`from=${dayFromNow(1)}`)).body.total, 0, 'from tomorrow: none yet');
  assert.equal((await list(`to=${dayFromNow(-1)}`)).body.total, 0, 'up to yesterday: none');
  assert.equal((await list(`from=${dayFromNow(1)}&to=${dayFromNow(0)}`)).status, 400, 'from after to');
  assert.equal((await list('from=banana')).status, 400);
  assert.equal((await list('status=cancelled&from=' + dayFromNow(-1))).status, 200);

  // export: same filters, real .xlsx, admin only
  assert.equal((await api.get('/api/orders/admin/export').set(auth(userToken))).status, 403);
  assert.equal((await api.get('/api/orders/admin/export')).status, 401);
  assert.equal((await api.get('/api/orders/admin/export?from=nope').set(auth(adminToken))).status, 400);
  const res = await binary(api.get(`/api/orders/admin/export?from=${dayFromNow(0)}`).set(auth(adminToken)));
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /spreadsheetml/);
  assert.match(res.headers['content-disposition'], /attachment; filename="orders-\d{4}-\d{2}-\d{2}\.xlsx"/);
  const ws = (await readSheet(res.body)).getWorksheet('Orders');
  assert.equal(ws.getRow(1).getCell(1).value, 'Order number');
  assert.equal(ws.rowCount - 1, all.total, 'one row per order');
  const slotCol = ws.getRow(1).values.indexOf('Delivery slot');
  assert.ok([...Array(ws.rowCount - 1).keys()].some((i) => ws.getRow(i + 2).values[slotCol]), 'delivery slot is exported');
});

test('products: Excel template, export and import (create, update, report bad rows)', async () => {
  const get = (p) => binary(api.get(`/api/products/admin/${p}`).set(auth(adminToken)));
  assert.equal((await api.get('/api/products/admin/export').set(auth(userToken))).status, 403);
  assert.equal((await api.get('/api/products/admin/template')).status, 401);

  const tpl = await get('template');
  assert.equal(tpl.status, 200);
  const tplWb = await readSheet(tpl.body);
  assert.deepEqual(tplWb.getWorksheet('Products').getRow(1).values.slice(1), ['Name', 'Description', 'Price', 'Stock', 'Category', 'Brand', 'MRP', 'Colours', 'Rating', 'Rating count', 'Attributes', 'Image URL', 'Active']);
  assert.ok(tplWb.getWorksheet('How to fill this in'));

  const exp = await get('export');
  assert.equal(exp.status, 200);
  const expWs = (await readSheet(exp.body)).getWorksheet('Products');
  const totalProducts = (await api.get('/api/products?limit=1&all=1').set(auth(adminToken))).body.total;
  assert.equal(expWs.rowCount - 1, totalProducts);

  // build a file: 1 new (+ new category), 1 update of an existing name in different capitals, 3 bad rows, 1 blank row
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Products');
  ws.addRow(['Name', 'Description', 'Price', 'Stock', 'Category', 'Image URL', 'Active']);
  ws.addRow(['Import Mug', 'A mug', 149.5, 12, 'Kitchen (import test)', '', 'Yes']);
  ws.addRow([product.name.toUpperCase(), 'Updated by import', 130, 5, 'Groceries', '', 'No']);
  ws.addRow(['No Price', '', '', 1, 'Groceries', '', '']);
  ws.addRow(['Bad Stock', '', 5, 1.5, 'Groceries', '', '']);
  ws.addRow(['Bad Image', '', 5, 1, 'Groceries', 'javascript:alert(1)', '']);
  ws.addRow([]);
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  const upload = (b, name = 'p.xlsx') => api.post('/api/products/admin/import').set(auth(adminToken)).attach('file', b, name);

  let r = await upload(buf);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.created, 1);
  assert.equal(r.body.updated, 1);
  assert.deepEqual(r.body.categoriesCreated, ['Kitchen (import test)']);
  assert.deepEqual(r.body.failed.map((f) => f.row), [4, 5, 6]);
  assert.match(r.body.failed[0].error, /Price/);
  assert.match(r.body.failed[1].error, /Stock/);
  assert.match(r.body.failed[2].error, /Image URL/);

  const mug = (await api.get('/api/products?search=Import Mug').set(auth(adminToken))).body.items[0];
  assert.equal(mug.price, 149.5);
  assert.equal(mug.category.name, 'Kitchen (import test)');
  const upd = (await api.get(`/api/products/${product._id}`).set(auth(adminToken))).body;
  assert.equal(upd.description, 'Updated by import');
  assert.equal(upd.price, 130);
  assert.equal(upd.active, false, 'Active=No hides it');
  assert.equal((await api.get(`/api/products/${product._id}`)).status, 404, 'shoppers no longer see it');
  // put it back for the other tests
  await api.put(`/api/products/${product._id}`).set(auth(adminToken)).send({ active: true, price: 120 });

  // importing the same file again updates, never duplicates
  r = await upload(buf);
  assert.equal(r.body.created, 0);
  assert.equal(r.body.updated, 2);
  await api.put(`/api/products/${product._id}`).set(auth(adminToken)).send({ active: true, price: 120 });

  // wrong file type, no file, no headings, not really excel, not admin
  assert.equal((await upload(Buffer.from('a,b'), 'p.csv')).status, 400);
  assert.equal((await api.post('/api/products/admin/import').set(auth(adminToken))).status, 400);
  assert.equal((await upload(Buffer.from('this is not a zip'))).status, 400);
  const noHead = new ExcelJS.Workbook(); noHead.addWorksheet('x').addRow(['foo', 'bar']);
  r = await upload(Buffer.from(await noHead.xlsx.writeBuffer()));
  assert.equal(r.status, 400);
  assert.match(r.body.message, /Name, Price and Category/);
  assert.equal((await api.post('/api/products/admin/import').set(auth(userToken)).attach('file', buf, 'p.xlsx')).status, 403);
});

test('banners: drag-and-drop order is saved, stale lists are refused', async () => {
  const mk = async (title) => (await api.post('/api/banners').set(auth(adminToken)).send({ title, image: 'https://example.com/' + title + '.png' })).body;
  const [a, b, c] = [await mk('Order A'), await mk('Order B'), await mk('Order C')];
  const put = (ids, token = adminToken) => api.put('/api/banners/order').set(auth(token)).send({ ids });
  const everyone = (await api.get('/api/banners/admin').set(auth(adminToken))).body.map((x) => x._id);

  const wanted = [c._id, ...everyone.filter((id) => id !== c._id)]; // move C to the front
  let r = await put(wanted);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.map((x) => x._id), wanted);
  assert.deepEqual((await api.get('/api/banners/admin').set(auth(adminToken))).body.map((x) => x._id), wanted, 'order persists');
  assert.equal((await api.get('/api/banners')).body[0]._id, c._id, 'shoppers see the new order');

  assert.equal((await put(everyone.slice(1))).status, 409, 'missing one -> list is stale');
  assert.equal((await put([...everyone, a._id])).status, 400, 'duplicate id');
  assert.equal((await put(['nope'])).status, 400);
  assert.equal((await put(wanted, userToken)).status, 403);
  assert.ok(b._id);
  for (const x of [a, b, c]) await api.delete(`/api/banners/${x._id}`).set(auth(adminToken));
});

test('store settings: contact details and map address are validated', async () => {
  const put = (body) => api.put('/api/settings').set(auth(adminToken)).send(body);
  let r = await put({
    contactPhone: '+91 98765 43210', contactEmail: 'help@shop.test', storeAddress: '12 Main St, Chennai',
    openingHours: 'Mon-Sat 9am-7pm', mapEmbedUrl: 'https://www.openstreetmap.org/export/embed.html?bbox=80.2,13.0,80.3,13.1',
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.contactPhone, '+91 98765 43210');
  assert.equal((await api.get('/api/settings')).body.storeAddress, '12 Main St, Chennai', 'public');
  for (const bad of [{ mapEmbedUrl: 'http://insecure.test/map' }, { mapEmbedUrl: 'javascript:alert(1)' }, { contactEmail: 'nope' }, { contactPhone: 'call me' }])
    assert.equal((await put(bad)).status, 400, JSON.stringify(bad));
  assert.equal((await put({ mapEmbedUrl: '' })).status, 200, 'can be cleared');
  assert.equal((await api.put('/api/settings').set(auth(userToken)).send({ contactPhone: '123456' })).status, 403);
  // the slots are read-only from the API
  await put({ deliverySlots: [{ id: 'x', label: 'x' }], maxDeliveryDays: 999 });
  const s = (await api.get('/api/settings')).body;
  assert.notEqual(s.maxDeliveryDays, 999);
  assert.ok(s.deliverySlots.some((x) => x.id === 'morning'));
});

// ---- product listing: brand / colour / price / discount / detail filters, facets, admin options ----
const { Product: ProductModel } = await import('../src/models/Product.js');
let plpCat;
const plp = {}; // the listing-test products by letter
const names = (r) => r.body.items.map((p) => p.name.replace('PLP ', '')).sort().join('');
const inOrder = (r) => r.body.items.map((p) => p.name.replace('PLP ', '')).join('');

test('products: brand, colours and MRP are validated; discount is worked out by the server', async () => {
  plpCat = (await api.post('/api/categories').set(auth(adminToken)).send({ name: 'Listing test' })).body;
  const make = (body) => api.post('/api/products').set(auth(adminToken)).send({ stock: 5, category: plpCat._id, ...body });

  // discount / rating sent by the client are ignored
  let r = await make({ name: 'PLP V', price: 600, mrp: 1000, brand: 'Acme Wear', colors: ['Blue', 'White'], attributes: { Collar: 'Spread', Fabric: 'Cotton' }, discount: 99, rating: 5, ratingCount: 1000 });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const v = r.body;
  assert.equal(v.discount, 40);
  assert.equal(v.rating, 0);
  assert.equal(v.ratingCount, 0);
  assert.deepEqual(v.colors, ['Blue', 'White']);

  r = await make({ name: 'PLP bad', price: 600, mrp: 500 });
  assert.equal(r.status, 400);
  assert.equal(r.body.message, 'MRP cannot be lower than the price');
  r = await make({ name: 'PLP bad', price: 600, mrp: 'abc' });
  assert.equal(r.status, 400);
  assert.equal(r.body.message, 'MRP must be a number, 0 or more');
  assert.equal((await make({ name: 'PLP bad', price: 600, mrp: -1 })).status, 400);
  assert.equal((await make({ name: 'PLP bad', price: 600, colors: '{"a":1}'.replace('{', '[{').replace('}', '}]') })).status, 400);
  assert.equal((await make({ name: 'PLP bad', price: 600, colors: Array.from({ length: 11 }, (_, i) => `Shade ${i}`) })).status, 400);
  assert.equal((await make({ name: 'PLP bad', price: 600, brand: 'x'.repeat(61) })).status, 400);
  assert.equal((await make({ name: 'PLP bad', price: 600, attributes: { 'a.b': 'x' } })).status, 400);
  assert.equal((await make({ name: 'PLP bad', price: 600, attributes: { $where: 'x' } })).status, 400);

  // multipart form (what the admin screen sends): colours as a JSON string; existing spellings are reused
  r = await api.post('/api/products').set(auth(adminToken))
    .field('name', 'PLP W').field('price', '300').field('mrp', '').field('stock', '1').field('category', plpCat._id)
    .field('brand', '  acme WEAR ').field('colors', JSON.stringify(['blue', 'Teal', 'BLUE']))
    .field('attributes', JSON.stringify({ collar: 'spread', fabric: 'Linen' }));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.brand, 'Acme Wear');
  assert.deepEqual(r.body.colors, ['Blue', 'Teal']);
  assert.deepEqual(r.body.attributes, { Collar: 'Spread', Fabric: 'Linen' });
  assert.equal(r.body.mrp, 0);
  assert.equal(r.body.discount, 0);
  const w = r.body;
  // comma-separated colours work too
  r = await api.put(`/api/products/${w._id}`).set(auth(adminToken)).send({ colors: 'white, Teal' });
  assert.deepEqual(r.body.colors, ['White', 'Teal']);

  // edit: changing only the price or only the MRP re-checks the pair and re-computes the discount
  const put = (body) => api.put(`/api/products/${v._id}`).set(auth(adminToken)).send(body);
  r = await put({ price: 1200 });
  assert.equal(r.status, 400);
  assert.equal(r.body.message, 'MRP cannot be lower than the price');
  r = await put({ price: 500 });
  assert.equal(r.body.discount, 50);
  r = await put({ mrp: 400 });
  assert.equal(r.status, 400);
  r = await put({ mrp: 2000 });
  assert.equal(r.body.discount, 75);
  r = await put({ mrp: '' });
  assert.equal(r.body.mrp, 0);
  assert.equal(r.body.discount, 0);
  r = await put({ discount: 80, rating: 4.9, ratingCount: 5 });
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.discount, r.body.rating, r.body.ratingCount], [0, 0, 0]);
  // the only product using a spelling may change it
  r = await api.put(`/api/products/${w._id}`).set(auth(adminToken)).send({ colors: ['teal'] });
  assert.deepEqual(r.body.colors, ['teal']);

  for (const p of [v, w]) assert.equal((await api.delete(`/api/products/${p._id}`).set(auth(adminToken))).status, 200);
});

test('product list: brand, colour, price, discount and detail filters + sort orders', async () => {
  const rows = [
    ['A', 500, 1000, 'Acme Wear', ['Blue', 'White'], { Collar: 'Spread', Fabric: 'Cotton' }, 4.5, 100],
    ['B', 800, 1000, 'Acme Wear', ['Blue', 'Green'], { Collar: 'Spread', Fabric: 'Linen' }, 3.9, 5000],
    ['C', 300, 0, 'Bolt', ['Red', 'Blue'], { Collar: 'Mandarin', Fabric: 'Cotton' }, 4.8, 20],
    ['D', 2000, 2500, 'Bolt', ['Black'], { Fabric: 'Linen' }, 0, 0],
    ['E', 100, 1000, 'Cedar', ['Green'], {}, 4.1, 900],
  ];
  for (const [letter, price, mrp, brand, colors, attributes, rating, ratingCount] of rows) {
    const r = await api.post('/api/products').set(auth(adminToken)).send({ name: `PLP ${letter}`, price, mrp, brand, colors, attributes, stock: 5, category: plpCat._id });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    plp[letter] = r.body;
    await ProductModel.updateOne({ _id: r.body._id }, { rating, ratingCount }); // ratings never come from the admin form
  }
  const hidden = await api.post('/api/products').set(auth(adminToken)).send({ name: 'PLP H', price: 50, mrp: 100, brand: 'Hidden Co', colors: ['Purple'], attributes: { Lining: 'Satin' }, active: false, category: plpCat._id });
  assert.equal(hidden.status, 201);
  assert.deepEqual([plp.A.discount, plp.B.discount, plp.C.discount, plp.D.discount, plp.E.discount], [50, 20, 0, 20, 90]);

  const list = (qs = '') => api.get(`/api/products?category=${plpCat._id}&limit=60${qs}`);
  let r = await list();
  assert.equal(r.body.total, 5);
  for (const key of ['brand', 'colors', 'mrp', 'discount', 'rating', 'ratingCount']) assert.ok(key in r.body.items[0], `${key} is in the list`);

  assert.equal(names(await list('&brand=Acme%20Wear')), 'AB');
  assert.equal(names(await list('&brand=Acme%20Wear&brand=Cedar')), 'ABE');
  assert.equal(names(await list('&brand=Nobody')), '');
  assert.equal(names(await list('&color=Green')), 'BE');
  assert.equal(names(await list('&color=Green&color=Red')), 'BCE');
  assert.equal(names(await list('&brand=Bolt&color=Blue')), 'C', 'different filters are AND');
  assert.equal(names(await list('&minPrice=300&maxPrice=800')), 'ABC');
  assert.equal(names(await list('&minPrice=801')), 'D');
  assert.equal(names(await list('&maxPrice=100')), 'E');
  assert.equal(names(await list('&discount=40')), 'AE');
  assert.equal(names(await list('&discount=20')), 'ABDE');
  assert.equal(names(await list('&attr.Collar=Spread')), 'AB');
  assert.equal(names(await list('&attr.Collar=Spread&attr.Fabric=Linen')), 'B');
  assert.equal(names(await list('&attr.Fabric=Cotton&attr.Fabric=Linen')), 'ABCD');
  assert.equal(names(await list('&attr.Collar=Spread&attr.Collar=Mandarin&color=Blue&maxPrice=500')), 'AC');
  assert.equal(names(await list('&search=acme')), 'AB', 'search also looks at the brand');

  // bad numbers
  for (const qs of ['&minPrice=abc', '&maxPrice=-1', '&discount=lots', '&discount=101', '&minPrice=1&minPrice=2']) {
    r = await list(qs);
    assert.equal(r.status, 400, qs);
    assert.ok(r.body.message);
  }
  // nothing from the address bar can turn into a database operator
  assert.equal((await list('&attr.$where=1&attr.a.b=1&attr.=x')).body.total, 5);
  assert.equal((await list('&brand[$ne]=x&color[$regex]=.*')).body.total, 5);
  assert.equal((await list('&brand=$ne')).body.total, 0);

  // hidden products: only for an admin asking for all
  assert.equal(names(await list('&brand=Hidden%20Co')), '');
  assert.equal(names(await list('&brand=Hidden%20Co&all=1').set(auth(adminToken))), 'H');

  assert.equal(inOrder(await list('&sort=price_asc')), 'ECABD');
  assert.equal(inOrder(await list('&sort=price_desc')), 'DBACE');
  assert.equal(inOrder(await list('&sort=discount')), 'EABDC');
  assert.equal(inOrder(await list('&sort=rating')), 'CAEBD');
  assert.equal(inOrder(await list('&sort=new')), 'EDCBA');
  assert.equal(inOrder(await list('&sort=recommended')), 'BEACD');
  assert.equal(inOrder(await list('&sort=nonsense')), 'BEACD', 'unknown sort = recommended');
  assert.equal(inOrder(await list()), 'BEACD');
  // paging keeps the order
  const p1 = await api.get(`/api/products?category=${plpCat._id}&sort=price_asc&limit=2&page=1`);
  const p3 = await api.get(`/api/products?category=${plpCat._id}&sort=price_asc&limit=2&page=3`);
  assert.equal(inOrder(p1) + inOrder(p3), 'ECD');
  assert.equal(p1.body.pages, 3);

  // a single product carries the new fields too
  r = await api.get(`/api/products/${plp.A._id}`);
  assert.deepEqual([r.body.brand, r.body.mrp, r.body.discount, r.body.rating, r.body.ratingCount], ['Acme Wear', 1000, 50, 4.5, 100]);
});

test('facets: counted from the database, each without its own filter', async () => {
  const facets = async (qs = '') => {
    const r = await api.get(`/api/products/facets?category=${plpCat._id}${qs}`);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    return r.body;
  };
  const pairs = (list) => list.map((x) => `${x.value}:${x.count}`).join(' ');

  let f = await facets();
  assert.equal(f.total, 5);
  assert.equal(pairs(f.brands), 'Acme Wear:2 Bolt:2 Cedar:1'); // count desc, then name; the hidden product is not counted
  assert.equal(pairs(f.colors), 'Blue:3 Green:2 Black:1 Red:1 White:1');
  assert.deepEqual(f.price, { min: 100, max: 2000 });
  assert.equal(pairs(f.discounts), '10:4 20:4 30:2 40:2');
  assert.deepEqual(f.attributes.map((a) => a.name), ['Collar', 'Fabric']);
  assert.equal(pairs(f.attributes[0].values), 'Spread:2 Mandarin:1');
  assert.equal(pairs(f.attributes[1].values), 'Cotton:2 Linen:2');

  // ticking a brand keeps the other brands, but narrows everything else
  f = await facets('&brand=Cedar');
  assert.equal(f.total, 1);
  assert.equal(pairs(f.brands), 'Acme Wear:2 Bolt:2 Cedar:1');
  assert.equal(pairs(f.colors), 'Green:1');
  assert.deepEqual(f.price, { min: 100, max: 100 });
  assert.equal(pairs(f.discounts), '10:1 20:1 30:1 40:1');
  assert.deepEqual(f.attributes, []);

  f = await facets('&color=Green');
  assert.equal(f.total, 2);
  assert.equal(pairs(f.colors), 'Blue:3 Green:2 Black:1 Red:1 White:1');
  assert.equal(pairs(f.brands), 'Acme Wear:1 Cedar:1');

  // the price range ignores the price filter (so the slider keeps its ends)
  f = await facets('&minPrice=300&maxPrice=800');
  assert.equal(f.total, 3);
  assert.deepEqual(f.price, { min: 100, max: 2000 });
  assert.equal(pairs(f.brands), 'Acme Wear:2 Bolt:1');

  f = await facets('&discount=40');
  assert.equal(f.total, 2);
  assert.equal(pairs(f.discounts), '10:4 20:4 30:2 40:2');
  assert.equal(pairs(f.brands), 'Acme Wear:1 Cedar:1');
  // a step nobody reaches is left out
  f = await facets('&brand=Bolt');
  assert.equal(pairs(f.discounts), '10:1 20:1');

  // a detail keeps its own values, the other details are narrowed
  f = await facets('&attr.Collar=Spread');
  assert.equal(f.total, 2);
  assert.equal(pairs(f.attributes[0].values), 'Spread:2 Mandarin:1');
  assert.equal(pairs(f.attributes[1].values), 'Cotton:1 Linen:1');
  f = await facets('&attr.Collar=Spread&attr.Fabric=Linen');
  assert.equal(f.total, 1);
  assert.equal(pairs(f.attributes[0].values), 'Spread:1'); // Collar among the Linen ones
  assert.equal(pairs(f.attributes[1].values), 'Cotton:1 Linen:1'); // Fabric among the Spread ones

  // nothing matches
  f = await facets('&search=zzz-nothing');
  assert.deepEqual(f, { total: 0, brands: [], colors: [], price: { min: 0, max: 0 }, discounts: [], attributes: [] });
  assert.equal((await api.get('/api/products/facets?minPrice=x')).status, 400);
  assert.equal((await api.get('/api/products/facets?category=nope')).status, 400);

  // across the whole shop, and never a hidden product
  const all = (await api.get('/api/products/facets')).body;
  assert.equal(all.total, (await api.get('/api/products?limit=1')).body.total);
  assert.ok(!all.brands.some((b) => b.value === 'Hidden Co' || b.value === ''));
  assert.ok(!all.attributes.some((a) => a.name === 'Lining'));
});

test('options for the admin form: admin only, every product, alphabetical', async () => {
  assert.equal((await api.get('/api/products/options')).status, 401);
  assert.equal((await api.get('/api/products/options').set(auth(userToken))).status, 403);
  const r = await api.get('/api/products/options').set(auth(adminToken));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.brands, ['Acme Wear', 'Bolt', 'Cedar', 'Hidden Co']);
  assert.deepEqual(r.body.colors, ['Black', 'Blue', 'Green', 'Purple', 'Red', 'White']);
  const byName = Object.fromEntries(r.body.attributes.map((a) => [a.name, a.values]));
  assert.deepEqual(byName.Collar, ['Mandarin', 'Spread']);
  assert.deepEqual(byName.Fabric, ['Cotton', 'Linen']);
  assert.deepEqual(byName.Lining, ['Satin']);
  assert.deepEqual(r.body.attributes.map((a) => a.name), [...r.body.attributes.map((a) => a.name)].sort((a, b) => a.localeCompare(b)));
});

test('demo pictures (SVG) in the uploads folder are served as images', async () => {
  const { productSvg, buildDemoCatalog } = await import('../src/seed-catalog.js');
  const svg = productSvg('shirt', 'Blue');
  assert.doesNotMatch(svg, /<script|\son\w+=|href|foreignObject/i);
  fs.writeFileSync(path.join(process.env.UPLOAD_DIR, 'demo-cat-test.svg'), svg);
  const r = await api.get('/uploads/demo-cat-test.svg');
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'], /^image\/svg\+xml/);

  // the catalogue itself: same every time, unique names, sensible numbers
  const items = buildDemoCatalog();
  assert.deepEqual(items, buildDemoCatalog());
  assert.ok(items.length >= 125 && items.length <= 135);
  assert.equal(new Set(items.map((p) => p.name.toLowerCase())).size, items.length);
  assert.equal(new Set(items.map((p) => p.file)).size, items.length);
  for (const p of items) {
    assert.ok(p.brand && p.colors.length >= 1 && p.colors.length <= 3 && p.price > 0, p.name);
    assert.ok(p.mrp === 0 || p.mrp >= p.price, p.name);
    assert.ok(p.rating === 0 || (p.rating >= 3.2 && p.rating <= 4.8), p.name);
  }
});

test('products Excel: the new columns are exported and imported', async () => {
  const HEAD = ['Name', 'Description', 'Price', 'Stock', 'Category', 'Brand', 'MRP', 'Colours', 'Rating', 'Rating count', 'Attributes', 'Image URL', 'Active'];
  const get = (p) => binary(api.get(`/api/products/admin/${p}`).set(auth(adminToken)));
  const upload = (b) => api.post('/api/products/admin/import').set(auth(adminToken)).attach('file', b, 'p.xlsx');
  const rowOf = (ws, name) => {
    for (let i = 2; i <= ws.rowCount; i++) if (ws.getRow(i).getCell(1).value === name) return ws.getRow(i).values.slice(1);
    return null;
  };

  const exp = await get('export');
  const expWs = (await readSheet(exp.body)).getWorksheet('Products');
  assert.deepEqual(expWs.getRow(1).values.slice(1), HEAD);
  const a = rowOf(expWs, 'PLP A');
  assert.deepEqual(a.slice(2, 11), [500, 5, 'Listing test', 'Acme Wear', 1000, 'Blue, White', 4.5, 100, 'Collar: Spread; Fabric: Cotton']);

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Products');
  ws.addRow(HEAD);
  ws.addRow(['Sheet Kurta', 'From a sheet', 750, 4, 'Listing test', 'acme wear', 1000, 'blue, Maroon, BLUE', 4.26, 1234, 'collar: spread; Sleeve: Long', '', 'Yes']);
  ws.addRow(['Sheet Plain', '', 90, 1, 'Listing test', '', '', '', '', '', '', '', '']);
  ws.addRow(['Sheet Bad MRP', '', 500, 1, 'Listing test', '', 400, '', '', '', '', '', '']);
  ws.addRow(['Sheet Bad Attr', '', 500, 1, 'Listing test', '', '', '', '', '', 'no colon here', '', '']);
  ws.addRow(['Sheet Bad Rating', '', 500, 1, 'Listing test', '', '', '', 9, '', '', '', '']);
  ws.addRow(['Sheet Bad Count', '', 500, 1, 'Listing test', '', '', '', 4, 1.5, '', '', '']);
  ws.addRow(['Sheet Bad Name', '', 500, 1, 'Listing test', '', '', '', '', '', 'a.b: c', '', '']);
  let r = await upload(Buffer.from(await wb.xlsx.writeBuffer()));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.created, 2, JSON.stringify(r.body));
  assert.deepEqual(r.body.failed.map((f) => f.row), [4, 5, 6, 7, 8]);
  assert.match(r.body.failed[0].error, /MRP cannot be lower/);
  assert.match(r.body.failed[1].error, /Attributes must look like/);
  assert.match(r.body.failed[2].error, /Rating/);
  assert.match(r.body.failed[3].error, /Rating count/);
  assert.match(r.body.failed[4].error, /not allowed/);

  const find = async (name) => (await api.get(`/api/products?search=${encodeURIComponent(name)}&all=1`).set(auth(adminToken))).body.items.find((p) => p.name === name);
  const kurta = await find('Sheet Kurta');
  assert.equal(kurta.brand, 'Acme Wear', 'existing spelling reused');
  assert.deepEqual(kurta.colors, ['Blue', 'Maroon']);
  assert.deepEqual([kurta.price, kurta.mrp, kurta.discount, kurta.rating, kurta.ratingCount], [750, 1000, 25, 4.3, 1234]);
  assert.deepEqual(kurta.attributes, { Collar: 'Spread', Sleeve: 'Long' });
  const plain = await find('Sheet Plain');
  assert.deepEqual([plain.brand, plain.colors, plain.mrp, plain.discount, plain.rating], ['', [], 0, 0, 0]);

  // round trip: the export, uploaded as it is, changes nothing
  const before = await find('PLP A');
  const again = await get('export');
  r = await upload(again.body);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.created, 0);
  assert.deepEqual(r.body.failed, []);
  const afterTrip = await find('PLP A');
  for (const key of ['brand', 'colors', 'price', 'mrp', 'discount', 'rating', 'ratingCount', 'attributes', 'stock', 'active']) assert.deepEqual(afterTrip[key], before[key], key);
  assert.deepEqual((await find('Sheet Kurta')).attributes, kurta.attributes);

  // an old-style sheet (no new columns) leaves brand, colours and details alone, and still re-computes the discount
  const old = new ExcelJS.Workbook();
  const ows = old.addWorksheet('Products');
  ows.addRow(['Name', 'Price', 'Category']);
  ows.addRow(['PLP A', 250, 'Listing test']);
  r = await upload(Buffer.from(await old.xlsx.writeBuffer()));
  assert.equal(r.body.updated, 1, JSON.stringify(r.body));
  const kept = await find('PLP A');
  assert.deepEqual([kept.price, kept.brand, kept.mrp, kept.discount, kept.colors, kept.attributes.Collar], [250, 'Acme Wear', 1000, 75, ['Blue', 'White'], 'Spread']);
  // ... and it may not push the price above the saved MRP
  const high = new ExcelJS.Workbook();
  const hws = high.addWorksheet('Products');
  hws.addRow(['Name', 'Price', 'Category']);
  hws.addRow(['PLP A', 5000, 'Listing test']);
  r = await upload(Buffer.from(await high.xlsx.writeBuffer()));
  assert.match(r.body.failed[0].error, /MRP cannot be lower/);

  // the template has the new headings and explains them
  const tpl = await readSheet((await get('template')).body);
  assert.deepEqual(tpl.getWorksheet('Products').getRow(1).values.slice(1), HEAD);
  const help = tpl.getWorksheet('How to fill this in').getColumn(1).values.join('\n');
  for (const word of ['Brand', 'MRP', 'Colours', 'Rating', 'Attributes']) assert.match(help, new RegExp(word));
});

test('admin products table: stock and status filters, admin-only', async () => {
  const cat = (await api.post('/api/categories').set(auth(adminToken)).send({ name: 'StockFilterCat' })).body;
  for (const p of [
    { name: 'SF out', price: 10, stock: 0 },
    { name: 'SF low', price: 10, stock: 3 },
    { name: 'SF plenty', price: 10, stock: 40, active: false },
  ]) assert.equal((await api.post('/api/products').set(auth(adminToken)).send({ ...p, category: cat._id })).status, 201);
  const q = (qs, token) => { const r = api.get(`/api/products?category=${cat._id}&${qs}`); return token ? r.set(auth(token)) : r; };
  const names = (res) => res.body.items.map((p) => p.name).sort();
  assert.deepEqual(names(await q('all=1&stock=out', adminToken)), ['SF out']);
  assert.deepEqual(names(await q('all=1&stock=low', adminToken)), ['SF low']);
  assert.deepEqual(names(await q('all=1&stock=in', adminToken)), ['SF low', 'SF plenty']);
  assert.deepEqual(names(await q('all=1&status=hidden', adminToken)), ['SF plenty']);
  assert.equal((await q('all=1&sort=stock_desc', adminToken)).body.items[0].name, 'SF plenty');
  assert.equal((await q('all=1&sort=stock_asc', adminToken)).body.items[0].name, 'SF out');
  assert.equal((await q('all=1&stock=nope', adminToken)).status, 400);
  // a shopper cannot use status=hidden to see hidden products
  assert.deepEqual(names(await q('all=1&status=hidden')), ['SF low', 'SF out']);
  assert.deepEqual(names(await q('all=1&status=hidden', userToken)), ['SF low', 'SF out']);
});

// ---------- Profile, password and order tracking ----------

const signUp = async (name, email, password = 'secret1') => {
  const r = await api.post('/api/auth/register').send({ name, email, password });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body;
};

test('profile: name and email can be updated, the email stays unique, the role cannot be changed', async () => {
  const me = await signUp('Priya', 'priya@test.local');
  await signUp('Taken', 'taken@test.local');
  const put = (body, token = me.token) => api.put('/api/auth/me').set(auth(token)).send(body);

  assert.equal((await api.put('/api/auth/me').send({ name: 'x' })).status, 401);

  let r = await put({ name: '  Priya K  ' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.user, { id: me.user.id, name: 'Priya K', email: 'priya@test.local', role: 'user' });

  // email is stored lower-case, and the returned token works
  r = await put({ email: '  Priya.K@Test.Local ' });
  assert.equal(r.status, 200);
  assert.equal(r.body.user.email, 'priya.k@test.local');
  assert.equal(r.body.user.name, 'Priya K'); // untouched
  const fresh = r.body.token;
  assert.ok(fresh);
  r = await api.get('/api/auth/me').set(auth(fresh));
  assert.equal(r.status, 200);
  assert.equal(r.body.user.email, 'priya.k@test.local');
  assert.equal((await api.post('/api/auth/login').send({ email: 'priya.k@test.local', password: 'secret1' })).status, 200);
  assert.equal((await api.post('/api/auth/login').send({ email: 'priya@test.local', password: 'secret1' })).status, 401);

  // your own current email is fine (any letter case); somebody else's is not
  assert.equal((await put({ name: 'Priya', email: 'PRIYA.K@test.local' })).status, 200);
  r = await put({ email: 'TAKEN@test.local' });
  assert.equal(r.status, 409);
  assert.equal(r.body.message, 'An account with this email already exists');

  r = await put({ email: 'not-an-email' });
  assert.equal(r.status, 400);
  assert.equal(r.body.message, 'Enter a valid email');
  r = await put({ name: '   ' });
  assert.equal(r.status, 400);
  assert.equal(r.body.message, 'Name is required');
  assert.equal((await put({ name: 'x'.repeat(81) })).status, 400);
  assert.equal((await put({})).status, 400);
  // nothing was changed by the refused requests
  assert.deepEqual((await api.get('/api/auth/me').set(auth(fresh))).body.user, { id: me.user.id, name: 'Priya', email: 'priya.k@test.local', role: 'user' });

  // role / password in the body are ignored
  r = await put({ name: 'Priya R', role: 'admin', password: 'hacked1', passwordHash: 'x' });
  assert.equal(r.status, 200);
  assert.equal(r.body.user.role, 'user');
  assert.equal((await api.get('/api/admin/stats').set(auth(r.body.token))).status, 403);
  assert.equal((await api.post('/api/auth/login').send({ email: 'priya.k@test.local', password: 'secret1' })).status, 200);
  assert.equal((await api.post('/api/auth/login').send({ email: 'priya.k@test.local', password: 'hacked1' })).status, 401);
});

test('password change: needs the current password, old one stops working', async () => {
  const me = await signUp('Kiran', 'kiran@test.local', 'oldpass1');
  const put = (body) => api.put('/api/auth/password').set(auth(me.token)).send(body);
  const login = (password) => api.post('/api/auth/login').send({ email: 'kiran@test.local', password });

  assert.equal((await api.put('/api/auth/password').send({ currentPassword: 'oldpass1', newPassword: 'newpass1' })).status, 401);

  // wrong current password is a 400 (a 401 would log the client out)
  let r = await put({ currentPassword: 'wrong', newPassword: 'newpass1' });
  assert.equal(r.status, 400);
  assert.equal(r.body.message, 'Current password is incorrect');
  assert.equal((await put({ newPassword: 'newpass1' })).status, 400);

  r = await put({ currentPassword: 'oldpass1', newPassword: '12345' });
  assert.equal(r.status, 400);
  assert.equal(r.body.message, 'New password must be at least 6 characters');
  r = await put({ currentPassword: 'oldpass1', newPassword: 'oldpass1' });
  assert.equal(r.status, 400);
  assert.equal(r.body.message, 'New password must be different from the current one');
  assert.equal((await login('oldpass1')).status, 200); // still unchanged

  r = await put({ currentPassword: 'oldpass1', newPassword: 'newpass1' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: true });
  assert.equal((await login('oldpass1')).status, 401);
  assert.equal((await login('newpass1')).status, 200);
  // the token from before the change is still valid
  assert.equal((await api.get('/api/auth/me').set(auth(me.token))).status, 200);
});

test('order tracking: own orders only, steps, delivery partner, no personal details', async () => {
  const buyer = await signUp('Meena', 'meena@test.local');
  const stranger = await signUp('Ravi', 'ravi@test.local');
  const cat = (await api.post('/api/categories').set(auth(adminToken)).send({ name: 'TrackCat' })).body;
  const item = (await api.post('/api/products').set(auth(adminToken)).send({ name: 'Track Item', price: 40, stock: 20, category: cat._id })).body;
  const buy = async (qty) => {
    const r = await api.post('/api/orders').set(auth(buyer.token)).send({ items: [{ productId: item._id, qty }], address });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    return r.body;
  };
  const track = (number, token) => { const r = api.get(`/api/orders/track/${encodeURIComponent(number)}`); return token ? r.set(auth(token)) : r; };
  const setStatus = (id, status) => api.patch(`/api/orders/${id}/status`).set(auth(adminToken)).send({ status });

  await api.put('/api/settings').set(auth(adminToken)).send({ contactPhone: '+91 98765 43210' });
  const order = await buy(3);
  assert.equal((await setStatus(order._id, 'confirmed')).status, 200);
  assert.equal((await setStatus(order._id, 'packed')).status, 200);

  // found whatever the letter case, with spaces around it
  let r = await track(` ${order.orderNumber.toLowerCase()} `, buyer.token);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const t = r.body;
  assert.equal(t.orderNumber, order.orderNumber);
  assert.deepEqual([t.status, t.statusLabel, t.itemCount, t.total, t.cancelled], ['packed', 'Packed', 3, order.total, false]);
  assert.equal(t.placedAt, order.createdAt);
  assert.equal('cancelledAt' in t, false);
  assert.deepEqual(t.steps.map((s) => s.status), ['placed', 'confirmed', 'packed', 'out_for_delivery', 'delivered']);
  assert.deepEqual(t.steps.map((s) => s.label), ['Placed', 'Confirmed', 'Packed', 'Out for delivery', 'Delivered']);
  assert.deepEqual(t.steps.map((s) => s.done), [true, true, true, false, false]);
  assert.deepEqual(t.steps.map((s) => s.current), [false, false, true, false, false]);
  assert.deepEqual(t.steps.map((s) => typeof s.at === 'string'), [true, true, true, false, false]);
  assert.deepEqual(t.steps.slice(3).map((s) => s.at), [null, null]);
  assert.equal(t.partner.name, 'Shop Express');
  assert.match(t.partner.trackingId, /^SE-[0-9A-Z]{8}$/);
  assert.equal(t.partner.phone, '+91 98765 43210');
  assert.deepEqual(t.partner.events.map((e) => e.event), ['Order received', 'Order confirmed by store', 'Packed at warehouse']);
  assert.ok(t.partner.events.every((e, i, all) => i === 0 || new Date(all[i - 1].at) <= new Date(e.at)));
  // the tracking id does not change between calls
  assert.equal((await track(order.orderNumber, buyer.token)).body.partner.trackingId, t.partner.trackingId);

  // nothing about the customer leaks out
  const text = JSON.stringify(t);
  for (const secret of [address.fullName, address.phone, address.line1, address.city, address.postalCode, 'Meena', 'meena@test.local', buyer.user.id])
    assert.equal(text.includes(secret), false, `response contains ${secret}`);
  for (const key of ['address', 'user', 'items', '_id']) assert.equal(key in t, false);

  // someone else's order looks exactly like one that does not exist
  r = await track(order.orderNumber, stranger.token);
  assert.equal(r.status, 404);
  assert.equal(r.body.message, 'No order with that number in your account');
  r = await track('ORD-NOPE', buyer.token);
  assert.equal(r.status, 404);
  assert.equal(r.body.message, 'No order with that number in your account');
  assert.equal((await track('.*', buyer.token)).status, 404); // regex characters are escaped
  assert.equal((await track(order.orderNumber.slice(0, -1), buyer.token)).status, 404); // whole number only
  assert.equal((await track(order.orderNumber)).status, 401);

  // an admin can look up any order
  r = await track(order.orderNumber, adminToken);
  assert.equal(r.status, 200);
  assert.equal(r.body.orderNumber, order.orderNumber);

  // delivered: every step done, the last one current
  await setStatus(order._id, 'out_for_delivery');
  await setStatus(order._id, 'delivered');
  r = await track(order.orderNumber, buyer.token);
  assert.deepEqual(r.body.steps.map((s) => s.done), [true, true, true, true, true]);
  assert.deepEqual(r.body.steps.map((s) => s.current), [false, false, false, false, true]);
  assert.equal(r.body.partner.events.at(-1).event, 'Delivered');

  // cancelled: the steps reached keep "done", none is current, and there is a cancelledAt
  const second = await buy(1);
  await setStatus(second._id, 'confirmed');
  assert.equal((await api.post(`/api/orders/${second._id}/cancel`).set(auth(buyer.token))).status, 200);
  r = await track(second.orderNumber, buyer.token);
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.status, r.body.statusLabel, r.body.cancelled], ['cancelled', 'Cancelled', true]);
  assert.equal(typeof r.body.cancelledAt, 'string');
  assert.deepEqual(r.body.steps.map((s) => s.status), ['placed', 'confirmed', 'packed', 'out_for_delivery', 'delivered']);
  assert.deepEqual(r.body.steps.map((s) => s.done), [true, true, false, false, false]);
  assert.ok(r.body.steps.every((s) => s.current === false));
  assert.deepEqual(r.body.partner.events.map((e) => e.event), ['Order received', 'Order confirmed by store', 'Shipment cancelled']);
  assert.notEqual(r.body.partner.trackingId, t.partner.trackingId);

  // "track" is not read as an order id, and the existing single-order route still works
  assert.equal((await api.get(`/api/orders/${order._id}`).set(auth(buyer.token))).status, 200);
});

test('settings: order tracking is on by default and the admin can switch it', async () => {
  const { defaultStoreConfig } = await import('../src/config/storeConfig.js');
  assert.equal(defaultStoreConfig.showOrderTracking, true);
  assert.equal((await api.get('/api/settings')).body.showOrderTracking, true);

  const put = (v, token = adminToken) => api.put('/api/settings').set(auth(token)).send({ showOrderTracking: v });
  assert.equal((await put(false, userToken)).status, 403);
  let r = await put(false);
  assert.equal(r.status, 200);
  assert.equal(r.body.showOrderTracking, false);
  assert.equal((await api.get('/api/settings')).body.showOrderTracking, false);
  assert.equal((await put('true')).body.showOrderTracking, true);
  assert.equal((await put('false')).body.showOrderTracking, false);
  assert.equal((await put('maybe')).status, 400);
  assert.equal((await api.get('/api/settings')).body.showOrderTracking, false);
  // other settings are kept when only this one is sent
  const before = (await api.get('/api/settings')).body;
  r = await put(true);
  assert.deepEqual(r.body, { ...before, showOrderTracking: true });
});
