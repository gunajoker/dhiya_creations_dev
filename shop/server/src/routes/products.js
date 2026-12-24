import { Router } from 'express';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { requireAuth, requireAdmin, jwtSecret } from '../middleware/auth.js';
import { uploadImage, removeUploadedFile } from '../middleware/upload.js';
import { HttpError, asyncHandler, escapeRegex, isId, str } from '../utils/http.js';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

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

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(60, Math.max(1, parseInt(req.query.limit) || 12));
    const filter = {};

    // Shoppers only see active products; admins can ask for everything with ?all=1.
    if (!(req.query.all === '1' && (await callerIsAdmin(req)))) filter.active = true;

    const search = str(req.query.search);
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: rx }, { description: rx }];
    }
    if (req.query.category) {
      if (!isId(req.query.category)) throw new HttpError(400, 'Invalid category');
      filter.category = req.query.category;
    }

    const [items, total] = await Promise.all([
      Product.find(filter)
        .populate('category', 'name')
        .sort('-createdAt')
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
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
        return { category, total, items: items.map((p) => ({ ...p, category: { _id: category._id, name: category.name } })) };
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
    res.json(product);
  })
);

// Reads and validates the product form fields (multipart or JSON).
async function readProductFields(body, { partial }) {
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
    out.attributes = {};
    for (const [k, v] of Object.entries(attrs || {})) {
      if (str(k) && str(String(v))) out.attributes[str(k).slice(0, 40)] = str(String(v)).slice(0, 100);
    }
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

      const fields = await readProductFields(req.body, { partial: true });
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
