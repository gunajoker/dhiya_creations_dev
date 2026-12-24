[<- Back to parent](../README.md)

# server

Express 5 + Mongoose API for the shop (JWT login, products, cart, addresses, cash-on-delivery orders, admin). Configure it through `.env` (see `.env.example`).

| Path | Description |
| --- | --- |
| `src/index.js` | Entry point: checks production settings, connects to MongoDB, creates the admin, starts the server |
| `src/app.js` | Builds the Express app: security headers, CORS, `/api/*` routes, `/uploads`, serves `client/dist` if built; CSP allows images from `https:`, `http:`, `blob:`, `data:` (scripts stay same-site) |
| `src/bootstrap.js` | `ensureAdmin()`: creates the first admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` if missing |
| `src/seed.js` | `npm run seed` creates the admin; `-- --demo` also adds sample categories and products; `-- --demo-if-empty` adds them only when there are no categories and no products |
| `src/config/storeConfig.js` | Default store settings (incl. `bannerIntervalSeconds`, default 5), order statuses, cancellable statuses, payment methods (`COD` only) |
| `src/middleware/auth.js` | JWT signing, `requireAuth`, `requireAdmin` |
| `src/middleware/upload.js` | Product and banner image upload (multer, JPG/PNG/WEBP/GIF, max 3 MB) and file cleanup |
| `src/utils/http.js` | `HttpError`, `asyncHandler`, id/regex/string helpers, JSON error handler |
| `scripts/dev-memory.js` | `npm run dev:memory`: runs the API on a local dev MongoDB stored in `server/.devdata` (demo data added only on first run via `--demo-if-empty`, data kept between restarts; delete `server/.devdata` to reset) |
| `.env.example` | Template for the environment variables (copy to `.env`; never commit `.env`) |

`.devdata/` (created by `npm run dev:memory`, git-ignored) holds the local dev database; it is not listed in the table because it is generated data.

Subfolders:
- [scripts](scripts/README.md) - dev helper scripts
- [src](src/README.md) - API source (routes, models, middleware, config, utils)
- [test](test/README.md) - API tests
