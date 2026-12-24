import { Router } from 'express';
import { Product } from '../models/Product.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError, asyncHandler, isId } from '../utils/http.js';

const router = Router();
router.use(requireAuth);

// Returns the saved cart with live product details. Products that were deleted
// or hidden since they were added are silently dropped.
async function populatedCart(user) {
  const ids = user.cart.map((c) => c.product);
  const products = await Product.find({ _id: { $in: ids }, active: true }).populate('category', 'name').lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));
  return user.cart
    .filter((c) => byId.has(String(c.product)))
    .map((c) => ({ product: byId.get(String(c.product)), qty: c.qty }));
}

router.get('/', asyncHandler(async (req, res) => res.json({ items: await populatedCart(req.user) })));

// Replaces the whole cart: body { items: [{ productId, qty }] }
router.put(
  '/',
  asyncHandler(async (req, res) => {
    const raw = Array.isArray(req.body.items) ? req.body.items : null;
    if (!raw || raw.length > 100) throw new HttpError(400, 'items must be a list of up to 100 products');

    const merged = new Map();
    for (const it of raw) {
      const qty = Number(it?.qty);
      if (!isId(it?.productId) || !Number.isInteger(qty) || qty < 1) continue; // skip junk rows
      merged.set(String(it.productId), Math.min(99, (merged.get(String(it.productId)) || 0) + qty));
    }

    req.user.cart = [...merged].map(([product, qty]) => ({ product, qty }));
    await req.user.save();
    res.json({ items: await populatedCart(req.user) });
  })
);

export default router;
