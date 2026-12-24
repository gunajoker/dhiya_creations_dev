import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { errorHandler } from './utils/http.js';
import { uploadDir } from './middleware/upload.js';
import authRoutes from './routes/auth.js';
import settingsRoutes from './routes/settings.js';
import categoryRoutes from './routes/categories.js';
import productRoutes from './routes/products.js';
import productSheetRoutes from './routes/productSheets.js';
import cartRoutes from './routes/cart.js';
import addressRoutes from './routes/addresses.js';
import orderRoutes from './routes/orders.js';
import adminRoutes from './routes/admin.js';
import bannerRoutes from './routes/banners.js';

const here = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          ...helmet.contentSecurityPolicy.getDefaultDirectives(),
          // Admins can paste image URLs from anywhere and preview chosen files (blob:), so images
          // may load from https/http and blob; scripts and everything else stay locked to this site.
          'img-src': ["'self'", 'data:', 'blob:', 'https:', 'http:'],
          // The Contact page can embed a map (https only; the address is set by the admin in Settings).
          'frame-src': ["'self'", 'https:'],
        },
      },
    })
  );
  app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(',') || true }));
  app.use(express.json({ limit: '100kb' }));
  app.use((req, _res, next) => {
    req.body ??= {}; // Express 5 leaves body undefined when none was sent
    next();
  });

  app.use('/uploads', express.static(uploadDir, { maxAge: '7d' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/products/admin', productSheetRoutes); // before /api/products so "admin" isn't read as an id
  app.use('/api/products', productRoutes);
  app.use('/api/cart', cartRoutes);
  app.use('/api/addresses', addressRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/banners', bannerRoutes);
  app.use('/api', (_req, res) => res.status(404).json({ message: 'Not found' }));

  // In production the built React app (client/dist) is served by this same server.
  const dist = path.resolve(here, '../../client/dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.use((req, res, next) => (req.method === 'GET' ? res.sendFile(path.join(dist, 'index.html')) : next()));
  }

  app.use(errorHandler);
  return app;
}
