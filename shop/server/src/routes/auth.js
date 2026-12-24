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

export default router;
