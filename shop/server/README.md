[<- Back to parent](../README.md)

# server

Express 5 + Mongoose API for the shop (JWT login, products, cart, addresses, cash-on-delivery orders, admin). Excel files (product import / export / template, orders export) are built with the `exceljs` dependency. Configure it through `.env` (see `.env.example`). It runs only against the remote MongoDB named by `MONGO_URI`; there is no local database mode.

| Path | Description |
| --- | --- |
| `src/index.js` | Entry point: checks production settings, stops with a message if `MONGO_URI` is missing, connects to MongoDB, creates the admin, starts the server |
| `src/app.js` | Builds the Express app: security headers, CORS, `/api/*` routes, `/uploads`, serves `client/dist` if built; CSP allows images from `https:`, `http:`, `blob:`, `data:` and frames from the site itself and `https:` (order tracking frames, Contact page map; scripts stay same-site); mounts `productSheets.js` at `/api/products/admin` before `/api/products` |
| `src/bootstrap.js` | `ensureAdmin()`: creates the first admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` if missing; `ensureMenuFlags()` (every start): sets `showInMenu` on older categories (first 5 by name in) |
| `src/seed.js` | `npm run seed` creates the admin; `-- --demo` also adds sample categories and products with pictures; `-- --demo-if-empty` adds them only when there are no categories and no products; `-- --demo-images` only adds pictures to sample products that have none; `-- --demo-banners` adds 3 sample homepage slides after existing banners (skips titles already present); a fresh demo seed adds the slides too; `-- --demo-catalog` adds the 130-product demo catalogue (also part of `--demo` / `--demo-if-empty`, safe to re-run) |
| `src/seed-catalog.js` | The demo catalogue behind `--demo-catalog`: 130 products with brand, colours, MRP, rating, filter details and generated SVG pictures |
| `src/config/storeConfig.js` | Default store settings (incl. `bannerIntervalSeconds`, default 5), order statuses, cancellable statuses, payment methods (`COD` only), `MAX_MENU_CATEGORIES` (5 categories in the top menu), `showOrderTracking` (order tracking widget, default on), `ORDER_STATUS_LABELS` and `TRACKING_STEPS` for the order tracker, contact details for the Contact page (`contactPhone`, `contactEmail`, `storeAddress`, `openingHours`, `mapEmbedUrl`), and the read-only checkout options `maxDeliveryDays` (30) and `deliverySlots` (morning / afternoon / evening; edit them here) |
| `src/middleware/auth.js` | JWT signing, `requireAuth`, `requireAdmin` |
| `src/middleware/upload.js` | Product and banner image upload (multer, JPG/PNG/WEBP/GIF, max 3 MB) and file cleanup; `uploadSheet` for the in-memory `.xlsx` product import (max 2 MB) |
| `src/utils/http.js` | `HttpError`, `asyncHandler`, id/regex/string helpers, JSON error handler |
| `src/utils/vocabulary.js` | Brands, colours and filter-detail names already in use; keeps one spelling per word |
| `.env.example` | Template for the environment variables with an Atlas-style `MONGO_URI` placeholder (copy to `.env`; never commit `.env`) |

Subfolders:
- [src](src/README.md) - API source (routes, models, middleware, config, utils)
- [test](test/README.md) - API tests
