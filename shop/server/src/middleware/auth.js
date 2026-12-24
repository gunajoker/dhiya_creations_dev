import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { HttpError, asyncHandler } from '../utils/http.js';

export const jwtSecret = () => process.env.JWT_SECRET || 'dev-only-secret';

export const signToken = (user) =>
  jwt.sign({ sub: String(user._id), role: user.role }, jwtSecret(), { expiresIn: '7d' });

export const publicUser = (u) => ({ id: String(u._id), name: u.name, email: u.email, role: u.role });

// Requires "Authorization: Bearer <token>"; loads the user and puts it on req.user.
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new HttpError(401, 'Please log in');

  let payload;
  try {
    payload = jwt.verify(token, jwtSecret());
  } catch {
    throw new HttpError(401, 'Session expired, please log in again');
  }
  const user = await User.findById(payload.sub);
  if (!user) throw new HttpError(401, 'Account no longer exists');
  req.user = user;
  next();
});

// Role is read from the database record, never trusted from the token alone.
export const requireAdmin = (req, _res, next) => {
  if (req.user?.role !== 'admin') return next(new HttpError(403, 'Admin access only'));
  next();
};
