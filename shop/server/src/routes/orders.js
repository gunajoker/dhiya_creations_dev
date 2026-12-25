import { Router } from 'express';
import ExcelJS from 'exceljs';
import crypto from 'node:crypto';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { getStoreSettings } from '../models/Setting.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { readAddress } from './addresses.js';
import { ORDER_STATUSES, ORDER_STATUS_LABELS, TRACKING_STEPS, CANCELLABLE_STATUSES } from '../config/storeConfig.js';
import { HttpError, asyncHandler, escapeRegex, isId, str } from '../utils/http.js';

const router = Router();
router.use(requireAuth);

const orderNumber = () =>
  'ORD-' + Date.now().toString(36).toUpperCase() + crypto.randomBytes(2).toString('hex').toUpperCase();

const ADDRESS_FIELDS = ['fullName', 'phone', 'line1', 'line2', 'city', 'state', 'postalCode', 'country'];
const snapshotAddress = (a) => Object.fromEntries(ADDRESS_FIELDS.map((k) => [k, a[k] ?? '']));

const pad2 = (n) => String(n).padStart(2, '0');
const dayString = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

// A calendar day typed as YYYY-MM-DD -> a Date at local midnight (or null when empty). Rejects 2026-02-31 and the like.
function readDay(v, label) {
  const s = str(v);
  if (!s) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + 'T00:00:00') : null;
  if (!d || Number.isNaN(+d) || dayString(d) !== s) throw new HttpError(400, `${label} must be a date like 2026-12-31`);
  return d;
}

// Delivery preference from checkout: optional day (tomorrow .. maxDeliveryDays ahead) and optional time slot.
function readDelivery(body, settings) {
  let deliveryDate = '';
  const day = readDay(body.deliveryDate, 'Delivery date');
  if (day) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const ahead = Math.round((day - today) / 86400000);
    const max = Number(settings.maxDeliveryDays) || 30;
    if (ahead < 1) throw new HttpError(400, 'Pick a delivery date from tomorrow onwards');
    if (ahead > max) throw new HttpError(400, `Pick a delivery date within the next ${max} days`);
    deliveryDate = dayString(day);
  }
  const slot = str(body.deliverySlot);
  if (slot && !(settings.deliverySlots || []).some((x) => x.id === slot)) throw new HttpError(400, 'Pick one of the delivery time slots');
  return { deliveryDate, deliverySlot: slot };
}

// Admin list/export filters: ?status=&search=&from=YYYY-MM-DD&to=YYYY-MM-DD (the "to" day is included).
function adminFilter(query) {
  const filter = {};
  if (query.status) {
    if (!ORDER_STATUSES.includes(query.status)) throw new HttpError(400, 'Unknown status');
    filter.status = query.status;
  }
  const search = str(query.search);
  if (search) filter.orderNumber = new RegExp(escapeRegex(search), 'i');
  const from = readDay(query.from, 'From date');
  const to = readDay(query.to, 'To date');
  if (from && to && from > to) throw new HttpError(400, 'The From date must not be after the To date');
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = from;
    if (to) filter.createdAt.$lt = new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1);
  }
  return filter;
}

// Adds a "canCancel" flag so the UI never has to know the status rules.
const present = (o) => {
  const obj = typeof o.toObject === 'function' ? o.toObject() : o;
  return { ...obj, canCancel: CANCELLABLE_STATUSES.includes(obj.status) };
};

const restock = (order) =>
  Promise.all(order.items.map((i) => Product.updateOne({ _id: i.product }, { $inc: { stock: i.qty } })));

// Atomically moves an order to "cancelled" only if it is still cancellable,
// then returns the stock. Returns null if it was no longer cancellable.
async function cancelIfAllowed(filter) {
  const order = await Order.findOneAndUpdate(
    { ...filter, status: { $in: CANCELLABLE_STATUSES } },
    { $set: { status: 'cancelled' }, $push: { statusHistory: { status: 'cancelled', at: new Date() } } },
    { returnDocument: 'after' }
  );
  if (order) await restock(order);
  return order;
}

// ---------- Customer ----------

// Place an order. Body: { items: [{productId, qty}], addressId | address, saveAddress?, deliveryDate?, deliverySlot? }
// Prices, stock and delivery fee are always taken from the database, never from the client.
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const raw = Array.isArray(req.body.items) ? req.body.items : [];
    const wanted = new Map();
    for (const it of raw) {
      const qty = Number(it?.qty);
      if (!isId(it?.productId) || !Number.isInteger(qty) || qty < 1 || qty > 99)
        throw new HttpError(400, 'Each item needs a valid product and a quantity from 1 to 99');
      wanted.set(String(it.productId), (wanted.get(String(it.productId)) || 0) + qty);
    }
    if (wanted.size === 0) throw new HttpError(400, 'Select at least one item to order');
    if (wanted.size > 50) throw new HttpError(400, 'Too many different items in one order');

    const products = await Product.find({ _id: { $in: [...wanted.keys()] } });
    const byId = new Map(products.map((p) => [String(p._id), p]));
    for (const [id, qty] of wanted) {
      const p = byId.get(id);
      if (!p || !p.active) throw new HttpError(400, 'One of the items is no longer available');
      if (qty > 99 || p.stock < qty)
        throw new HttpError(409, p.stock === 0 ? `"${p.name}" is out of stock` : `Only ${p.stock} of "${p.name}" left`);
    }

    // Delivery address: a saved one, or a one-off typed at checkout.
    let address;
    const savedAddress = req.body.addressId ? req.user.addresses.id(req.body.addressId) : null;
    if (req.body.addressId) {
      if (!savedAddress) throw new HttpError(400, 'Saved address not found');
      address = snapshotAddress(savedAddress);
    } else {
      address = readAddress(req.body.address || {});
    }

    const settings = await getStoreSettings();
    const delivery = readDelivery(req.body, settings);
    const deliveryFee = Math.max(0, Number(settings.deliveryFee) || 0);
    const items = [...wanted].map(([id, qty]) => {
      const p = byId.get(id);
      return { product: p._id, name: p.name, price: p.price, image: p.image, qty };
    });
    const subtotal = Math.round(items.reduce((s, i) => s + i.price * i.qty, 0) * 100) / 100;

    // Reserve stock one product at a time (conditional update, so two buyers
    // can never both take the last unit). Undo everything if anything fails.
    const reserved = [];
    let order;
    try {
      for (const [id, qty] of wanted) {
        const r = await Product.updateOne({ _id: id, active: true, stock: { $gte: qty } }, { $inc: { stock: -qty } });
        if (r.modifiedCount !== 1) throw new HttpError(409, `"${byId.get(id).name}" just ran out of stock`);
        reserved.push([id, qty]);
      }
      order = await Order.create({
        orderNumber: orderNumber(),
        user: req.user._id,
        items,
        address,
        subtotal,
        deliveryFee,
        total: Math.round((subtotal + deliveryFee) * 100) / 100,
        paymentMethod: 'COD',
        ...delivery,
        status: 'placed',
        statusHistory: [{ status: 'placed', at: new Date() }],
      });
    } catch (err) {
      await Promise.all(reserved.map(([id, qty]) => Product.updateOne({ _id: id }, { $inc: { stock: qty } })));
      throw err;
    }

    // Remove ordered products from the saved cart (anything not selected stays).
    const update = { $pull: { cart: { product: { $in: [...wanted.keys()] } } } };
    await User.updateOne({ _id: req.user._id }, update);
    if (!req.body.addressId && req.body.saveAddress === true && req.user.addresses.length < 10) {
      await User.updateOne(
        { _id: req.user._id },
        { $push: { addresses: { ...readAddress(req.body.address), isDefault: req.user.addresses.length === 0 } } }
      );
    }

    res.status(201).json(present(order));
  })
);

router.get(
  '/mine',
  asyncHandler(async (req, res) => {
    const orders = await Order.find({ user: req.user._id }).sort('-createdAt').lean();
    res.json(orders.map(present));
  })
);

// ---------- Order tracking (declared before "/:id" so "track" isn't read as an id) ----------

// The (made-up) delivery partner shown by the tracking widget, and how it words each status.
const PARTNER_NAME = 'Shop Express';
const PARTNER_EVENTS = {
  placed: 'Order received',
  confirmed: 'Order confirmed by store',
  packed: 'Packed at warehouse',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Shipment cancelled',
};

// Always the same for the same order: "SE-" + 8 letters/digits worked out from the order id.
const trackingId = (order) =>
  'SE-' +
  BigInt('0x' + crypto.createHash('sha256').update(String(order._id)).digest('hex'))
    .toString(36)
    .toUpperCase()
    .slice(0, 8);

// What the tracking widget shows. Deliberately leaves out the customer's name, address and phone.
function trackingView(order, settings) {
  const history = [...(order.statusHistory || [])].filter((h) => h?.at).sort((a, b) => new Date(a.at) - new Date(b.at));
  const reachedAt = new Map();
  for (const h of history) if (!reachedAt.has(h.status)) reachedAt.set(h.status, h.at);
  if (!reachedAt.has('placed')) reachedAt.set('placed', order.createdAt);

  const cancelled = order.status === 'cancelled';
  const position = TRACKING_STEPS.indexOf(order.status);
  const view = {
    orderNumber: order.orderNumber,
    status: order.status,
    statusLabel: ORDER_STATUS_LABELS[order.status] || order.status,
    placedAt: order.createdAt,
    itemCount: (order.items || []).reduce((n, i) => n + (Number(i.qty) || 0), 0),
    total: order.total,
    deliveryDate: order.deliveryDate || '',
    deliverySlot: order.deliverySlot || '',
    cancelled,
    steps: TRACKING_STEPS.map((status, i) => ({
      status,
      label: ORDER_STATUS_LABELS[status],
      // A cancelled order keeps the steps it had reached; otherwise everything up to the current status is done.
      done: cancelled ? reachedAt.has(status) : i <= position,
      current: !cancelled && i === position,
      at: reachedAt.get(status) ?? null,
    })),
    partner: {
      name: PARTNER_NAME,
      trackingId: trackingId(order),
      phone: str(settings.contactPhone),
      events: history.filter((h) => PARTNER_EVENTS[h.status]).map((h) => ({ event: PARTNER_EVENTS[h.status], at: h.at })),
    },
  };
  if (cancelled) view.cancelledAt = reachedAt.get('cancelled') ?? order.updatedAt ?? null;
  return view;
}

// Look up one of your own orders by its order number (any letter case). An admin may look up any order.
// Someone else's order answers exactly like a number that does not exist.
router.get(
  '/track/:orderNumber',
  asyncHandler(async (req, res) => {
    const number = str(req.params.orderNumber);
    const notFound = new HttpError(404, 'No order with that number in your account');
    if (!number || number.length > 40) throw notFound;
    const filter = { orderNumber: new RegExp(`^${escapeRegex(number)}$`, 'i') };
    if (req.user.role !== 'admin') filter.user = req.user._id;
    const order = await Order.findOne(filter).lean();
    if (!order) throw notFound;
    res.json(trackingView(order, await getStoreSettings()));
  })
);

// ---------- Admin (declared before "/:id" so "admin" isn't read as an id) ----------

router.get(
  '/admin/all',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
    const filter = adminFilter(req.query);

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate('user', 'name email')
        .sort('-createdAt')
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
    ]);
    res.json({ items: orders.map(present), total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

// Excel download of the orders matching the same filters as the list above (newest first, at most 5000 rows).
router.get(
  '/admin/export',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const orders = await Order.find(adminFilter(req.query)).populate('user', 'name email').sort('-createdAt').limit(5000).lean();
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Orders');
    ws.columns = [
      { header: 'Order number', key: 'orderNumber', width: 20 },
      { header: 'Placed on', key: 'placed', width: 20 },
      { header: 'Customer', key: 'customer', width: 22 },
      { header: 'Email', key: 'email', width: 28 },
      { header: 'Status', key: 'status', width: 16 },
      { header: 'Items', key: 'items', width: 46 },
      { header: 'Subtotal', key: 'subtotal', width: 12 },
      { header: 'Delivery fee', key: 'deliveryFee', width: 12 },
      { header: 'Total', key: 'total', width: 12 },
      { header: 'Payment', key: 'paymentMethod', width: 10 },
      { header: 'Delivery date', key: 'deliveryDate', width: 14 },
      { header: 'Delivery slot', key: 'deliverySlot', width: 14 },
      { header: 'Deliver to', key: 'address', width: 60 },
    ];
    ws.getRow(1).font = { bold: true };
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    for (const o of orders) {
      const a = o.address || {};
      ws.addRow({
        orderNumber: o.orderNumber,
        placed: o.createdAt,
        customer: o.user?.name || '',
        email: o.user?.email || '',
        status: o.status,
        items: o.items.map((i) => `${i.name} x ${i.qty}`).join('; '),
        subtotal: o.subtotal,
        deliveryFee: o.deliveryFee,
        total: o.total,
        paymentMethod: o.paymentMethod,
        deliveryDate: o.deliveryDate || '',
        deliverySlot: o.deliverySlot || '',
        address: [a.fullName, a.phone, a.line1, a.line2, a.city, a.state, a.postalCode, a.country].filter(Boolean).join(', '),
      });
    }
    ws.getColumn('placed').numFmt = 'yyyy-mm-dd hh:mm';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="orders-${dayString(new Date())}.xlsx"`);
    await wb.xlsx.write(res);
    res.end();
  })
);

router.patch(
  '/:id/status',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const next = str(req.body.status);
    if (!isId(req.params.id)) throw new HttpError(404, 'Order not found');
    if (!ORDER_STATUSES.includes(next)) throw new HttpError(400, 'Unknown status');

    const order = await Order.findById(req.params.id);
    if (!order) throw new HttpError(404, 'Order not found');
    if (order.status === 'delivered' || order.status === 'cancelled')
      throw new HttpError(409, `This order is already ${order.status} and can't be changed`);

    if (next === 'cancelled') {
      const done = await cancelIfAllowed({ _id: order._id });
      if (!done) throw new HttpError(409, "It's already out for delivery, so it can't be cancelled now");
      return res.json(present(done));
    }

    if (ORDER_STATUSES.indexOf(next) <= ORDER_STATUSES.indexOf(order.status))
      throw new HttpError(409, 'An order can only move forward');

    // Only applies if nobody changed it since we read it.
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, status: order.status },
      { $set: { status: next }, $push: { statusHistory: { status: next, at: new Date() } } },
      { returnDocument: 'after' }
    );
    if (!updated) throw new HttpError(409, 'The order was just changed by someone else - refresh and try again');
    res.json(present(updated));
  })
);

// ---------- Single order (owner or admin) ----------

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) throw new HttpError(404, 'Order not found');
    const order = await Order.findById(req.params.id).populate('user', 'name email').lean();
    const ownerId = String(order?.user?._id ?? order?.user);
    if (!order || (req.user.role !== 'admin' && ownerId !== String(req.user._id)))
      throw new HttpError(404, 'Order not found');
    res.json(present(order));
  })
);

router.post(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) throw new HttpError(404, 'Order not found');
    const filter = { _id: req.params.id, user: req.user._id };
    const order = await Order.findOne(filter);
    if (!order) throw new HttpError(404, 'Order not found');
    const done = await cancelIfAllowed(filter);
    if (!done) {
      throw new HttpError(
        409,
        order.status === 'cancelled' ? 'This order is already cancelled' : "This order is already out for delivery, so it can't be cancelled"
      );
    }
    res.json(present(done));
  })
);

export default router;
