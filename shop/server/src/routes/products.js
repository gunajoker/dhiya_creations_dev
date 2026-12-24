import { Router } from 'express';
import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { requireAuth, requireAdmin, jwtSecret } from '../middleware/auth.js';
import { uploadImage, removeUploadedFile } from '../middleware/upload.js';
import { HttpError, asyncHandler, escapeRegex, isId, str } from '../utils/http.js';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { isAttrName, loadVocabulary, makeCanon } from '../utils/vocabulary.js';

const router = Router();

// Is the caller an admin? (optional auth - public shoppers just get false)
async function callerIsAdmin(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return false;
  try {
    const payload = jwt.verify(header.slice(7), jwtSecret());
    const user = await User.findById(payload.sub).select('role');
    return user?.role === 'admin';
  } catch {
    return false;
  }
}

// Products saved before brand / colours / MRP existed have no such fields; give every product the same shape.
const withDefaults = (p) => ({ ...p, brand: p.brand ?? '', colors: p.colors ?? [], mrp: p.mrp ?? 0, discount: p.discount ?? 0, rating: p.rating ?? 0, ratingCount: p.ratingCount ?? 0 });

// ---- filters shared by the product list and the facets ----
// Express 5 gives a repeated query param as an array and a single one as a string. Only plain strings are
// ever used (never an object from the query), so nothing typed in the address bar can become a Mongo operator.
const many = (v) =>
  [...new Set((Array.isArray(v) ? v : [v]).filter((x) => typeof x === 'string').map((x) => x.trim()).filter(Boolean))].slice(0, 50);

function queryNumber(query, key, label, max = Infinity) {
  const raw = query[key];
  if (raw === undefined || raw === '') return null;
  const n = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > max) throw new HttpError(400, `${label} must be a number${max === Infinity ? ', 0 or more' : ` from 0 to ${max}`}`);
  return n;
}

// Reads ?search= &category= &brand= &color= &minPrice= &maxPrice= &discount= &attr.<Name>= into one tidy object.
function readFilters(query) {
  const f = { search: str(query.search), category: null, brands: many(query.brand), colors: many(query.color), attrs: new Map() };
  if (query.category) {
    if (!isId(query.category)) throw new HttpError(400, 'Invalid category');
    f.category = new mongoose.Types.ObjectId(query.category);
  }
  f.minPrice = queryNumber(query, 'minPrice', 'Minimum price');
  f.maxPrice = queryNumber(query, 'maxPrice', 'Maximum price');
  f.discount = queryNumber(query, 'discount', 'Discount', 100);
  for (const key of Object.keys(query)) {
    if (!key.startsWith('attr.')) continue;
    const name = key.slice(5).trim();
    const values = many(query[key]);
    if (isAttrName(name) && values.length) f.attrs.set(name, values); // names with "." or "$" are ignored
  }
  return f;
}

// Turns the filters into a MongoDB query. `except` leaves one filter out ('brand', 'color', 'price',
// 'discount' or 'attr:<Name>'): that is how each facet is counted without its own filter.
function buildQuery(f, { activeOnly = true, except = '' } = {}) {
  const q = {};
  if (activeOnly) q.active = true;
  if (f.search) {
    const rx = new RegExp(escapeRegex(f.search), 'i');
    q.$or = [{ name: rx }, { description: rx }, { brand: rx }];
  }
  if (f.category) q.category = f.category;
  if (f.brands.length && except !== 'brand') q.brand = { $in: f.brands };
  if (f.colors.length && except !== 'color') q.colors = { $in: f.colors };
  if (except !== 'price' && (f.minPrice !== null || f.maxPrice !== null)) {
    q.price = {};
    if (f.minPrice !== null) q.price.$gte = f.minPrice;
    if (f.maxPrice !== null) q.price.$lte = f.maxPrice;
  }
  if (f.discount > 0 && except !== 'discount') q.discount = { $gte: f.discount };
  for (const [name, values] of f.attrs) if (except !== `attr:${name}`) q[`attributes.${name}`] = { $in: values };
  return q;
}

// ?sort= ... (the _id at the end keeps the order steady from page to page)
const SORTS = {
  recommended: { ratingCount: -1, rating: -1, createdAt: -1, _id: -1 },
  new: { createdAt: -1, _id: -1 },
  price_asc: { price: 1, ratingCount: -1, _id: -1 },
  price_desc: { price: -1, ratingCount: -1, _id: -1 },
  discount: { discount: -1, ratingCount: -1, _id: -1 },
  rating: { rating: -1, ratingCount: -1, _id: -1 },
  stock_asc: { stock: 1, name: 1, _id: -1 },
  stock_desc: { stock: -1, name: 1, _id: -1 },
  name: { name: 1, _id: -1 },
};

// Extra filters for the admin products table (only honoured together with ?all=1 from an admin).
const STOCK_FILTERS = { out: { $lte: 0 }, low: { $gte: 1, $lte: 5 }, in: { $gt: 0 } };
const STATUS_FILTERS = { visible: true, hidden: false };

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(60, Math.max(1, parseInt(req.query.limit) || 12));

    // Shoppers only see active products; admins can ask for everything with ?all=1.
    const seeAll = req.query.all === '1' && (await callerIsAdmin(req));
    const filter = buildQuery(readFilters(req.query), { activeOnly: !seeAll });
    if (seeAll) {
      const { stock, status } = req.query;
      if (typeof stock === 'string' && stock) {
        if (!Object.hasOwn(STOCK_FILTERS, stock)) throw new HttpError(400, 'Stock filter must be out, low or in');
        filter.stock = STOCK_FILTERS[stock];
      }
      if (typeof status === 'string' && status) {
        if (!Object.hasOwn(STATUS_FILTERS, status)) throw new HttpError(400, 'Status filter must be visible or hidden');
        filter.active = STATUS_FILTERS[status];
      }
    }
    const sort = (typeof req.query.sort === 'string' && Object.hasOwn(SORTS, req.query.sort) && SORTS[req.query.sort]) || SORTS.recommended;

    const [items, total] = await Promise.all([
      Product.find(filter)
        .populate('category', 'name')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
    ]);
    res.json({ items: items.map(withDefaults), total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

// Everything the shop's filter panel shows, counted from the database (nothing is hard-coded): brands, colours,
// price range, discount steps and the filter details (Collar, Fabric ...). Each one is counted with all the
// OTHER filters applied but not its own, so ticking one brand does not make the other brands disappear.
// (Declared before "/:id" so "facets" isn't read as a product id.)
const DISCOUNT_STEPS = [10, 20, 30, 40];
const byCountThenName = (a, b) => b.count - a.count || a.value.localeCompare(b.value, 'en', { sensitivity: 'base' }) || (a.value < b.value ? -1 : 1);
const attributeCounts = (match) =>
  Product.aggregate([
    { $match: match },
    { $project: { a: { $objectToArray: { $ifNull: ['$attributes', {}] } } } },
    { $unwind: '$a' },
    { $group: { _id: { k: '$a.k', v: '$a.v' }, count: { $sum: 1 } } },
  ]);

router.get(
  '/facets',
  asyncHandler(async (req, res) => {
    const f = readFilters(req.query);
    const filteredAttrs = [...f.attrs.keys()];
    const [total, brands, colors, price, discounts, attrsAll, ...attrsOwn] = await Promise.all([
      Product.countDocuments(buildQuery(f)),
      Product.aggregate([{ $match: buildQuery(f, { except: 'brand' }) }, { $group: { _id: '$brand', count: { $sum: 1 } } }]),
      Product.aggregate([{ $match: buildQuery(f, { except: 'color' }) }, { $unwind: '$colors' }, { $group: { _id: '$colors', count: { $sum: 1 } } }]),
      Product.aggregate([{ $match: buildQuery(f, { except: 'price' }) }, { $group: { _id: null, min: { $min: '$price' }, max: { $max: '$price' } } }]),
      Product.aggregate([
        { $match: buildQuery(f, { except: 'discount' }) },
        { $group: { _id: null, ...Object.fromEntries(DISCOUNT_STEPS.map((d) => [`d${d}`, { $sum: { $cond: [{ $gte: ['$discount', d] }, 1, 0] } }])) } },
      ]),
      attributeCounts(buildQuery(f)),
      // an attribute that is being filtered on is counted again without its own filter
      ...filteredAttrs.map((name) => attributeCounts(buildQuery(f, { except: `attr:${name}` }))),
    ]);

    const values = (rows) => rows.filter((r) => typeof r._id === 'string' && r._id).map((r) => ({ value: r._id, count: r.count })).sort(byCountThenName);
    const attributes = new Map();
    const addAttr = (rows, only) => {
      for (const { _id, count } of rows) {
        if (typeof _id.k !== 'string' || typeof _id.v !== 'string' || !_id.v) continue;
        if (only ? _id.k !== only : f.attrs.has(_id.k)) continue;
        if (!attributes.has(_id.k)) attributes.set(_id.k, []);
        attributes.get(_id.k).push({ value: _id.v, count });
      }
    };
    addAttr(attrsAll, null);
    filteredAttrs.forEach((name, i) => addAttr(attrsOwn[i], name));

    res.json({
      total,
      brands: values(brands),
      colors: values(colors),
      price: { min: price[0]?.min ?? 0, max: price[0]?.max ?? 0 },
      discounts: DISCOUNT_STEPS.map((d) => ({ value: d, count: discounts[0]?.[`d${d}`] ?? 0 })).filter((d) => d.count > 0),
      attributes: [...attributes.keys()]
        .sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }) || (a < b ? -1 : 1))
        .map((name) => ({ name, values: attributes.get(name).sort(byCountThenName) })),
    });
  })
);

// Suggestions for the admin product form: every brand, colour and filter detail already used by any
// product (visible or hidden), alphabetically. (Also declared before "/:id".)
router.get(
  '/options',
  requireAuth,
  requireAdmin,
  asyncHandler(async (_req, res) => {
    res.json(await loadVocabulary());
  })
);

// Homepage: one section per category with its newest visible products, e.g.
// [{ category: {_id, name}, items: [...], total: 14 }, ...]. Categories with nothing to show are left out.
// (Declared before "/:id" so "home" isn't read as a product id.)
router.get(
  '/home',
  asyncHandler(async (req, res) => {
    const perCategory = Math.min(24, Math.max(1, parseInt(req.query.perCategory) || 8));
    const categories = await Category.find().sort('name').lean();
    const sections = await Promise.all(
      categories.map(async (category) => {
        const filter = { category: category._id, active: true };
        const [items, total] = await Promise.all([
          Product.find(filter).sort('-createdAt').limit(perCategory).lean(),
          Product.countDocuments(filter),
        ]);
        // same shape as the normal product list (category populated with its name)
        return { category, total, items: items.map((p) => ({ ...withDefaults(p), category: { _id: category._id, name: category.name } })) };
      })
    );
    res.json(sections.filter((s) => s.total > 0));
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) throw new HttpError(404, 'Product not found');
    const product = await Product.findById(req.params.id).populate('category', 'name').lean();
    if (!product || (!product.active && !(await callerIsAdmin(req)))) throw new HttpError(404, 'Product not found');
    res.json(withDefaults(product));
  })
);

// "colors" arrives as a JSON array string (the admin form), a real array (JSON body) or "Blue, White".
function readColors(raw) {
  let list = raw;
  if (typeof raw === 'string') {
    const text = raw.trim();
    if (text.startsWith('[')) {
      try { list = JSON.parse(text); } catch { list = null; }
    } else list = text.split(',');
  }
  if (!Array.isArray(list) || list.some((c) => typeof c !== 'string')) throw new HttpError(400, 'Colours must be a list like ["Blue","White"]');
  const seen = new Set();
  const out = [];
  for (const c of list.map((x) => x.trim()).filter(Boolean)) {
    if (c.length > 30) throw new HttpError(400, 'A colour name is too long (30 characters max)');
    if (!seen.has(c.toLowerCase())) { seen.add(c.toLowerCase()); out.push(c); }
  }
  if (out.length > 10) throw new HttpError(400, 'At most 10 colours per product');
  return out;
}

// Reads and validates the product form fields (multipart or JSON). rating, ratingCount and discount are
// never read from the form. `excludeId` = the product being edited (its own old spellings don't count
// when looking for an existing spelling of a brand / colour / detail).
async function readProductFields(body, { partial, excludeId }) {
  const out = {};
  const has = (k) => body[k] !== undefined;

  if (!partial || has('name')) {
    out.name = str(body.name);
    if (!out.name) throw new HttpError(400, 'Product name is required');
  }
  if (has('description')) out.description = str(body.description);
  if (!partial || has('price')) {
    out.price = Number(body.price);
    if (body.price === '' || !Number.isFinite(out.price) || out.price < 0)
      throw new HttpError(400, 'Price must be a number, 0 or more');
  }
  if (!partial || has('stock')) {
    out.stock = Number(body.stock ?? 0);
    if (!Number.isInteger(out.stock) || out.stock < 0) throw new HttpError(400, 'Stock must be a whole number, 0 or more');
  }
  if (!partial || has('category')) {
    if (!isId(body.category) || !(await Category.exists({ _id: body.category })))
      throw new HttpError(400, 'Pick a valid category');
    out.category = body.category;
  }
  if (has('active')) out.active = body.active === true || body.active === 'true';
  if (has('attributes')) {
    let attrs = body.attributes;
    if (typeof attrs === 'string') {
      try { attrs = JSON.parse(attrs || '{}'); } catch { throw new HttpError(400, 'Attributes must be valid JSON'); }
    }
    if (attrs === null || typeof attrs !== 'object' || Array.isArray(attrs)) throw new HttpError(400, 'Attributes must be valid JSON');
    out.attributes = {};
    for (const [k, v] of Object.entries(attrs)) {
      const name = str(k).slice(0, 40).trim();
      const value = str(String(v ?? '')).slice(0, 100).trim();
      if (!name || !value) continue;
      if (!isAttrName(name)) throw new HttpError(400, 'A detail name cannot contain a dot or a $ sign');
      out.attributes[name] = value;
    }
  }
  if (has('brand')) {
    out.brand = str(body.brand);
    if (out.brand.length > 60) throw new HttpError(400, 'Brand is too long (60 characters max)');
  }
  if (has('mrp')) {
    const blank = body.mrp === '' || body.mrp === null;
    out.mrp = blank ? 0 : typeof body.mrp === 'boolean' || Array.isArray(body.mrp) ? NaN : Number(body.mrp);
    if (!Number.isFinite(out.mrp) || out.mrp < 0) throw new HttpError(400, 'MRP must be a number, 0 or more');
  }
  if (has('colors')) out.colors = readColors(body.colors);
  // On a new product the pair is checked here; on an edit the model checks it against the saved values too.
  if (out.mrp > 0 && out.price !== undefined && out.mrp < out.price) throw new HttpError(400, 'MRP cannot be lower than the price');

  // One spelling per word: "roadster" becomes "Roadster" when another product already says so.
  if (out.brand || out.colors?.length || (out.attributes && Object.keys(out.attributes).length)) {
    const canon = makeCanon(await loadVocabulary(excludeId ? { _id: { $ne: excludeId } } : {}));
    if (out.brand) out.brand = canon.brand(out.brand);
    if (out.colors) out.colors = out.colors.map((c) => canon.color(c));
    if (out.attributes) out.attributes = canon.attributes(out.attributes);
  }
  return out;
}

router.post(
  '/',
  requireAuth,
  requireAdmin,
  uploadImage,
  asyncHandler(async (req, res) => {
    try {
      const fields = await readProductFields(req.body, { partial: false });
      fields.image = req.file ? `/uploads/${req.file.filename}` : str(req.body.image);
      const product = await Product.create(fields);
      res.status(201).json(await product.populate('category', 'name'));
    } catch (err) {
      if (req.file) removeUploadedFile(`/uploads/${req.file.filename}`); // don't leave orphan files
      throw err;
    }
  })
);

router.put(
  '/:id',
  requireAuth,
  requireAdmin,
  uploadImage,
  asyncHandler(async (req, res) => {
    try {
      if (!isId(req.params.id)) throw new HttpError(404, 'Product not found');
      const product = await Product.findById(req.params.id);
      if (!product) throw new HttpError(404, 'Product not found');

      const fields = await readProductFields(req.body, { partial: true, excludeId: product._id });
      const oldImage = product.image;
      if (req.file) fields.image = `/uploads/${req.file.filename}`;
      else if (req.body.image !== undefined) fields.image = str(req.body.image);

      product.set(fields);
      await product.save();
      if (fields.image !== undefined && fields.image !== oldImage) removeUploadedFile(oldImage);
      res.json(await product.populate('category', 'name'));
    } catch (err) {
      if (req.file) removeUploadedFile(`/uploads/${req.file.filename}`);
      throw err;
    }
  })
);

router.delete(
  '/:id',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) throw new HttpError(404, 'Product not found');
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) throw new HttpError(404, 'Product not found');
    removeUploadedFile(product.image);
    res.json({ ok: true });
  })
);

export default router;
