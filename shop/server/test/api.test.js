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
