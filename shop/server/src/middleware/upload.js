import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { HttpError } from '../utils/http.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const uploadDir = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(here, '../../uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const allowed = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };

export const uploadImage = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    // Random name + extension chosen from the verified mime type (never the client's filename).
    filename: (_req, file, cb) => cb(null, crypto.randomBytes(12).toString('hex') + allowed[file.mimetype]),
  }),
  limits: { fileSize: 3 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) =>
    allowed[file.mimetype] ? cb(null, true) : cb(new HttpError(400, 'Only JPG, PNG, WEBP or GIF images are allowed')),
}).single('imageFile');

// Deletes a previously uploaded file; ignores external URLs.
export function removeUploadedFile(imagePath) {
  if (!imagePath || !imagePath.startsWith('/uploads/')) return;
  const file = path.join(uploadDir, path.basename(imagePath));
  fs.unlink(file, () => {});
}

// Excel files for the bulk product import: kept in memory (never written to disk), 2 MB max, .xlsx only.
export const uploadSheet = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) =>
    /\.xlsx$/i.test(file.originalname || '') ? cb(null, true) : cb(new HttpError(400, 'Please choose an Excel file (.xlsx)')),
}).single('file');
