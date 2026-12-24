import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { HttpError, asyncHandler, isId, str } from '../utils/http.js';

const router = Router();
router.use(requireAuth);

const REQUIRED = ['fullName', 'phone', 'line1', 'city', 'state', 'postalCode'];
const LABELS = {
  fullName: 'Full name',
  phone: 'Phone',
  line1: 'Address line 1',
  city: 'City',
  state: 'State',
  postalCode: 'Postal code',
};

// Shared with the order route (checkout with a one-off address).
export function readAddress(body) {
  const a = {
    label: str(body.label) || 'Home',
    fullName: str(body.fullName),
    phone: str(body.phone),
    line1: str(body.line1),
    line2: str(body.line2),
    city: str(body.city),
    state: str(body.state),
    postalCode: str(body.postalCode),
    country: str(body.country) || 'India',
  };
  for (const k of REQUIRED) if (!a[k]) throw new HttpError(400, `${LABELS[k]} is required`);
  if (!/^[0-9+()\-\s]{7,15}$/.test(a.phone)) throw new HttpError(400, 'Enter a valid phone number');
  return a;
}

router.get('/', (req, res) => res.json(req.user.addresses));

router.post(
  '/',
  asyncHandler(async (req, res) => {
    if (req.user.addresses.length >= 10) throw new HttpError(400, 'You can save up to 10 addresses');
    const addr = readAddress(req.body);
    const makeDefault = req.body.isDefault === true || req.user.addresses.length === 0;
    if (makeDefault) req.user.addresses.forEach((a) => (a.isDefault = false));
    req.user.addresses.push({ ...addr, isDefault: makeDefault });
    await req.user.save();
    res.status(201).json(req.user.addresses);
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const addr = isId(req.params.id) && req.user.addresses.id(req.params.id);
    if (!addr) throw new HttpError(404, 'Address not found');
    addr.set(readAddress(req.body));
    if (req.body.isDefault === true) req.user.addresses.forEach((a) => (a.isDefault = a.id === addr.id));
    await req.user.save();
    res.json(req.user.addresses);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const addr = isId(req.params.id) && req.user.addresses.id(req.params.id);
    if (!addr) throw new HttpError(404, 'Address not found');
    const wasDefault = addr.isDefault;
    addr.deleteOne();
    if (wasDefault && req.user.addresses.length) req.user.addresses[0].isDefault = true;
    await req.user.save();
    res.json(req.user.addresses);
  })
);

export default router;
