[<- Back to parent](../README.md)

# src

| File | Description |
| --- | --- |
| `index.js` | Entry point: checks production settings, connects to MongoDB, creates the admin, starts the server |
| `app.js` | Builds the Express app: security headers, CORS, `/api/*` routes, `/uploads`, serves `client/dist` if built |
| `bootstrap.js` | `ensureAdmin()`: creates the first admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` if missing |
| `seed.js` | Seed script, see below |

## Seed (`seed.js`)

| Command | Effect |
| --- | --- |
| `npm run seed` | Creates the admin account (from `.env`) only |
| `npm run seed -- --demo` | Also adds the sample categories and products (always, skipping ones that already exist) |
| `npm run seed -- --demo-if-empty` | Adds the samples only when there are no categories and no products (used by `npm run dev:memory`) |

Subfolders:
- [config](config/README.md) - default store settings
- [middleware](middleware/README.md) - auth and upload middleware
- [models](models/README.md) - Mongoose models
- [routes](routes/README.md) - API endpoints
- [utils](utils/README.md) - shared helpers
