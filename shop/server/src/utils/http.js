import mongoose from 'mongoose';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Wraps an async route so rejected promises reach the error handler.
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const isId = (v) => mongoose.isValidObjectId(v) && String(v).length === 24;

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const str = (v) => (typeof v === 'string' ? v.trim() : '');

// Express error handler: turns known errors into clean JSON responses.
export function errorHandler(err, req, res, _next) {
  let status = err.status || 500;
  let message = err.message || 'Server error';

  if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors).map((e) => e.message).join(', ');
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid id or value';
  } else if (err.code === 11000) {
    status = 409;
    message = 'That value already exists';
  } else if (err.name === 'MulterError') {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Image is too large (max 3 MB)' : err.message;
  }

  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 ? 'Server error' : message });
}
