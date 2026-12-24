import { Router } from 'express';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.use(requireAuth, requireAdmin);

router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const [products, customers, orders, newOrders, revenue, lowStock] = await Promise.all([
      Product.countDocuments(),
      User.countDocuments({ role: 'user' }),
      Order.countDocuments(),
      Order.countDocuments({ status: 'placed' }),
      // Cash is only collected on delivery, so revenue counts delivered orders only.
      Order.aggregate([{ $match: { status: 'delivered' } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
      Product.find({ active: true, stock: { $lte: 5 } }).select('name stock').sort('stock').limit(10).lean(),
    ]);
    res.json({ products, customers, orders, newOrders, revenue: revenue[0]?.total || 0, lowStock });
  })
);

export default router;
