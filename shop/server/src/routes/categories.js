import { Router } from 'express';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { HttpError, asyncHandler, isId, str } from '../utils/http.js';
import { MAX_MENU_CATEGORIES } from '../config/storeConfig.js';

const router = Router();

router.get('/', asyncHandler(async (_req, res) => res.json(await Category.find().sort('name').lean())));

const menuFull = (excludeId) => Category.countDocuments({ showInMenu: true, ...(excludeId && { _id: { $ne: excludeId } }) }).then((n) => n >= MAX_MENU_CATEGORIES);
const menuFullError = () => new HttpError(409, `Only ${MAX_MENU_CATEGORIES} categories can be in the top menu. Remove one first.`);

router.post(
  '/',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const name = str(req.body.name);
    if (!name) throw new HttpError(400, 'Category name is required');
    // Not said explicitly -> goes into the menu while there is room, otherwise it stays out.
    const full = await menuFull();
    const want = typeof req.body.showInMenu === 'boolean' ? req.body.showInMenu : !full;
    if (want && full) throw menuFullError();
    res.status(201).json(await Category.create({ name, showInMenu: want }));
  })
);

router.put(
  '/:id',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) throw new HttpError(404, 'Category not found');
    const update = {};
    if (req.body.name !== undefined) {
      update.name = str(req.body.name);
      if (!update.name) throw new HttpError(400, 'Category name is required');
    }
    if (req.body.showInMenu !== undefined) {
      if (typeof req.body.showInMenu !== 'boolean') throw new HttpError(400, 'showInMenu must be true or false');
      update.showInMenu = req.body.showInMenu;
      if (update.showInMenu && (await menuFull(req.params.id))) throw menuFullError();
    }
    if (!Object.keys(update).length) throw new HttpError(400, 'Nothing to change');
    const cat = await Category.findByIdAndUpdate(req.params.id, update, { returnDocument: 'after', runValidators: true });
    if (!cat) throw new HttpError(404, 'Category not found');
    // Two admins ticking boxes at the same moment could both pass the check above: undo the later one.
    if (update.showInMenu && (await Category.countDocuments({ showInMenu: true })) > MAX_MENU_CATEGORIES) {
      await Category.updateOne({ _id: cat._id }, { showInMenu: false });
      throw menuFullError();
    }
    res.json(cat);
  })
);

router.delete(
  '/:id',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) throw new HttpError(404, 'Category not found');
    if (await Product.exists({ category: req.params.id }))
      throw new HttpError(409, 'Move or delete the products in this category first');
    const cat = await Category.findByIdAndDelete(req.params.id);
    if (!cat) throw new HttpError(404, 'Category not found');
    res.json({ ok: true });
  })
);

export default router;
