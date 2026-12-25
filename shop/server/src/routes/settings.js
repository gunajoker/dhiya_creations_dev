import { Router } from 'express';
import { Setting, getStoreSettings } from '../models/Setting.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { HttpError, asyncHandler, str } from '../utils/http.js';

const router = Router();

// Public: the storefront needs the name, colours, currency and delivery fee.
router.get('/', asyncHandler(async (_req, res) => res.json(await getStoreSettings())));

router.put(
  '/',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const b = req.body || {};
    const next = {};
    for (const key of ['storeName', 'tagline', 'logoUrl', 'currencySymbol', 'supportText']) {
      if (b[key] !== undefined) next[key] = str(b[key]).slice(0, 200);
    }
    for (const key of ['storeAddress', 'openingHours']) {
      if (b[key] !== undefined) next[key] = str(b[key]).slice(0, 300);
    }
    if (b.contactPhone !== undefined) {
      next.contactPhone = str(b.contactPhone).slice(0, 30);
      if (next.contactPhone && !/^[0-9+()\-\s.]{5,30}$/.test(next.contactPhone)) throw new HttpError(400, 'Phone can only have digits, spaces and + ( ) - .');
    }
    if (b.contactEmail !== undefined) {
      next.contactEmail = str(b.contactEmail).slice(0, 120);
      if (next.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.contactEmail)) throw new HttpError(400, 'Enter a valid contact email');
    }
    if (b.mapEmbedUrl !== undefined) {
      next.mapEmbedUrl = str(b.mapEmbedUrl).slice(0, 600);
      if (next.mapEmbedUrl && !/^https:\/\/[^\s"'<>]+$/i.test(next.mapEmbedUrl)) throw new HttpError(400, 'The map address must start with https:// (use the map provider\'s "Embed a map" link)');
    }
    if (b.primaryColor !== undefined) {
      if (!/^#[0-9a-fA-F]{6}$/.test(b.primaryColor)) throw new HttpError(400, 'Colour must look like #2563eb');
      next.primaryColor = b.primaryColor;
    }
    if (b.deliveryFee !== undefined) {
      const fee = Number(b.deliveryFee);
      if (!Number.isFinite(fee) || fee < 0) throw new HttpError(400, 'Delivery fee must be 0 or more');
      next.deliveryFee = fee;
    }
    if (b.bannerIntervalSeconds !== undefined) {
      const secs = Number(b.bannerIntervalSeconds);
      if (!Number.isFinite(secs) || secs < 2 || secs > 30) throw new HttpError(400, 'Banner time must be between 2 and 30 seconds');
      next.bannerIntervalSeconds = secs;
    }
    if (b.showOrderTracking !== undefined) {
      const v = b.showOrderTracking;
      if (v !== true && v !== false && v !== 'true' && v !== 'false') throw new HttpError(400, 'Order tracking must be switched on or off');
      next.showOrderTracking = v === true || v === 'true';
    }
    if (next.storeName === '') throw new HttpError(400, 'Store name cannot be empty');

    const current = (await Setting.findOne({ key: 'store' }))?.value || {};
    await Setting.findOneAndUpdate({ key: 'store' }, { value: { ...current, ...next } }, { upsert: true });
    res.json(await getStoreSettings());
  })
);

export default router;
