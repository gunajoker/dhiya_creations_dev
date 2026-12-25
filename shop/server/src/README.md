[<- Back to parent](../README.md)

# src

| File | Description |
| --- | --- |
| `index.js` | Entry point: checks production settings, stops with a message if `MONGO_URI` is missing, connects to MongoDB, creates the admin, starts the server |
| `app.js` | Builds the Express app: security headers, CORS, `/api/*` routes, `/uploads`, serves `client/dist` if built; CSP `frame-src` allows `'self'` and `https:` (order tracking frames, Contact page map); mounts the product sheet router at `/api/products/admin` |
| `bootstrap.js` | `ensureAdmin()`: creates the first admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` if missing; `ensureMenuFlags()` (runs on every start) sets `showInMenu` on categories that lack it (first 5 by name in) |
| `seed.js` | Seed script, see below |
| `seed-catalog.js` | Demo catalogue used by `seed.js`: builds 130 products (same data on every run), draws their SVG pictures, and gives the 8 original sample products a brand, colours, MRP, rating and filter details |

## Seed (`seed.js`)

Every command writes to the database named by `MONGO_URI` in `.env` and stops with a message if it is missing.

| Command | Effect |
| --- | --- |
| `npm run seed` | Creates the admin account (from `.env`) only |
| `npm run seed -- --demo` | Also adds the sample categories (in the top menu) and products, with pictures (always, skipping ones that already exist) |
| `npm run seed -- --demo-if-empty` | Adds the samples only when there are no categories and no products |
| `npm run seed -- --demo-images` | Only gives sample products their pictures; products that already have an image are left alone |
| `npm run seed -- --demo-banners` | Adds 3 sample homepage slides (Cash on delivery, Groceries, Electronics; the last two link to their category) after any existing banners; skips a slide whose title already exists, never changes your own banners, safe to re-run |
| `npm run seed -- --demo-catalog` | Adds the demo catalogue: 130 products (Fashion 90, Electronics 20, Groceries 20) with brand, colours, MRP, rating and filter details, each with a generated picture (`uploads/demo-cat-<slug>.svg`); a product whose name already exists is skipped, so it is safe to re-run; the 8 original samples are filled in only while their brand is empty |

`--demo` and `--demo-if-empty` also add the sample slides and the demo catalogue. Pictures come from `seed-assets/`, are copied into the uploads folder and set on demo products without an image (banner images are copied as `demo-banner-*.png`).

Subfolders:
- [config](config/README.md) - default store settings
- [middleware](middleware/README.md) - auth and upload middleware
- [models](models/README.md) - Mongoose models
- [routes](routes/README.md) - API endpoints
- [seed-assets](seed-assets/README.md) - sample product and banner pictures used by the seed script
- [utils](utils/README.md) - shared helpers
