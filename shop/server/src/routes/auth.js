import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { User } from '../models/User.js';
import { requireAuth, signToken, publicUser } from '../middleware/auth.js';
import { HttpError, asyncHandler, str } from '../utils/http.js';

const router = Router();

// Slows down password guessing. Disabled under tests.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === 'test' ? 0 : 50,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts, try again in a few minutes' },
});

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post(
  '/register',
  authLimiter,
  asyncHandler(async (req, res) => {
    const name = str(req.body.name);
    const email = str(req.body.email).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!name) throw new HttpError(400, 'Name is required');
    if (!emailRe.test(email)) throw new HttpError(400, 'Enter a valid email');
    if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
    if (await User.exists({ email })) throw new HttpError(409, 'An account with this email already exists');

    // Role is always "user" here - admins are created by seed / ADMIN_EMAIL only.
    const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10), role: 'user' });
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  })
);

router.post(
  '/login',
  authLimiter,
  asyncHandler(async (req, res) => {
    const email = str(req.body.email).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const user = await User.findOne({ email }).select('+passwordHash');
    const ok = user && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) throw new HttpError(401, 'Incorrect email or password');
    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

// Update your own name and/or email. Body: { name?, email? }. Anything else in the body (role, password...) is ignored.
// Answers with the user and a fresh token, so the client can replace both.
router.put(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const b = req.body || {};
    const next = {};
    if (b.name !== undefined) {
      next.name = str(b.name);
      if (!next.name) throw new HttpError(400, 'Name is required');
      if (next.name.length > 80) throw new HttpError(400, 'Name can be at most 80 characters');
    }
    if (b.email !== undefined) {
      next.email = str(b.email).toLowerCase();
      if (!emailRe.test(next.email) || next.email.length > 254) throw new HttpError(400, 'Enter a valid email');
      if (await User.exists({ email: next.email, _id: { $ne: req.user._id } }))
        throw new HttpError(409, 'An account with this email already exists');
    }
    if (Object.keys(next).length === 0) throw new HttpError(400, 'Send a name or an email to update');

    let user;
    try {
      user = await User.findByIdAndUpdate(req.user._id, { $set: next }, { returnDocument: 'after', runValidators: true });
    } catch (err) {
      // Someone took the same email between the check above and the save (unique index).
      if (err?.code === 11000) throw new HttpError(409, 'An account with this email already exists');
      throw err;
    }
    if (!user) throw new HttpError(401, 'Account no longer exists');
    res.json({ user: publicUser(user), token: signToken(user) });
  })
);

// Change your own password. Body: { currentPassword, newPassword }.
// A wrong current password is a 400, not a 401: the client treats 401 as "session expired".
router.put(
  '/password',
  authLimiter,
  requireAuth,
  asyncHandler(async (req, res) => {
    const b = req.body || {};
    const currentPassword = typeof b.currentPassword === 'string' ? b.currentPassword : '';
    const newPassword = typeof b.newPassword === 'string' ? b.newPassword : '';

    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) throw new HttpError(401, 'Account no longer exists');
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) throw new HttpError(400, 'Current password is incorrect');
    if (newPassword.length < 6) throw new HttpError(400, 'New password must be at least 6 characters');
    if (newPassword === currentPassword) throw new HttpError(400, 'New password must be different from the current one');

    await User.updateOne({ _id: user._id }, { $set: { passwordHash: await bcrypt.hash(newPassword, 10) } });
    res.json({ ok: true });
  })
);

export default router;
