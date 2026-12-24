import { Router } from 'express';
import { Banner } from '../models/Banner.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { uploadImage, removeUploadedFile } from '../middleware/upload.js';
import { HttpError, asyncHandler, isId, str } from '../utils/http.js';

const router = Router();
const MAX_BANNERS = 20;

// Click-through links must be a normal web address or a path on this site.
// This blocks "javascript:" and similar links an admin could paste by mistake.
function readLink(v) {
  const s = str(v);
  if (!s) return '';
  if (/^https?:\/\//i.test(s) || (s.startsWith('/') && !s.startsWith('//'))) return s.slice(0, 500);
  throw new HttpError(400, 'Link must start with http://, https:// or /');
}

function readImageUrl(v) {
  const s = str(v);
  if (s && !/^https?:\/\//i.test(s) && !s.startsWith('/uploads/')) throw new HttpError(400, 'Image URL must start with http:// or https://');
  return s;
}

function readFields(body, { partial }) {
  const out = {};
  const has = (k) => body[k] !== undefined;
  if (has('title')) out.title = str(body.title).slice(0, 120);
  if (has('subtitle')) out.subtitle = str(body.subtitle).slice(0, 240);
  if (has('linkUrl')) out.linkUrl = readLink(body.linkUrl);
  if (has('active')) out.active = body.active === true || body.active === 'true';
  if (has('sortOrder')) {
    out.sortOrder = Number(body.sortOrder);
    if (!Number.isInteger(out.sortOrder)) throw new HttpError(400, 'Order must be a whole number');
  } else if (!partial) {
    out.sortOrder = 0;
  }
  return out;
}

// Public: only active slides, in display order.
router.get('/', asyncHandler(async (_req, res) => res.json(await Banner.find({ active: true }).sort('sortOrder createdAt').lean())));

// Admin: every slide, including hidden ones.
router.get(
  '/admin',
  requireAuth,
  requireAdmin,
  asyncHandler(async (_req, res) => res.json(await Banner.find().sort('sortOrder createdAt').lean()))
);

router.post(
  '/',
  requireAuth,
  requireAdmin,
  uploadImage,
  asyncHandler(async (req, res) => {
    const uploaded = req.file ? `/uploads/${req.file.filename}` : '';
    try {
      if ((await Banner.countDocuments()) >= MAX_BANNERS) throw new HttpError(400, `You can have up to ${MAX_BANNERS} banners`);
      const fields = readFields(req.body, { partial: false });
      fields.image = uploaded || readImageUrl(req.body.image);
      if (!fields.image) throw new HttpError(400, 'Upload an image or paste an image URL');
      res.status(201).json(await Banner.create(fields));
    } catch (err) {
      removeUploadedFile(uploaded); // don't leave orphan files behind
      throw err;
    }
  })
);

// Drag-and-drop ordering: body { ids: [every banner id, in the new order] }. Must list all banners exactly once,
// so a stale screen can't silently scramble the order (declared before "/:id").
router.put(
  '/order',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const ids = Array.isArray(req.body.ids) ? req.body.ids.map(String) : [];
    if (!ids.every(isId) || new Set(ids).size !== ids.length) throw new HttpError(400, 'ids must be a list of different banner ids');
    const existing = (await Banner.find().select('_id').lean()).map((b) => String(b._id));
    if (existing.length !== ids.length || !existing.every((id) => ids.includes(id)))
      throw new HttpError(409, 'The banner list has changed. Refresh the page and try again.');
    await Banner.bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { sortOrder: i } } })));
    res.json(await Banner.find().sort('sortOrder createdAt').lean());
  })
);

router.put(
  '/:id',
  requireAuth,
  requireAdmin,
  uploadImage,
  asyncHandler(async (req, res) => {
    const uploaded = req.file ? `/uploads/${req.file.filename}` : '';
    try {
      if (!isId(req.params.id)) throw new HttpError(404, 'Banner not found');
      const banner = await Banner.findById(req.params.id);
      if (!banner) throw new HttpError(404, 'Banner not found');

      const fields = readFields(req.body, { partial: true });
      const oldImage = banner.image;
      if (uploaded) fields.image = uploaded;
      else if (req.body.image !== undefined) {
        fields.image = readImageUrl(req.body.image);
        if (!fields.image) throw new HttpError(400, 'A banner needs an image');
      }

      banner.set(fields);
      await banner.save();
      if (fields.image && fields.image !== oldImage) removeUploadedFile(oldImage);
      res.json(banner);
    } catch (err) {
      removeUploadedFile(uploaded);
      throw err;
    }
  })
);

router.delete(
  '/:id',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) throw new HttpError(404, 'Banner not found');
    const banner = await Banner.findByIdAndDelete(req.params.id);
    if (!banner) throw new HttpError(404, 'Banner not found');
    removeUploadedFile(banner.image);
    res.json({ ok: true });
  })
);

export default router;
