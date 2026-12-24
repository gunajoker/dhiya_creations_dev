# Shop – reusable e-commerce starter (React + Node + MongoDB)

Cash-on-delivery store with a customer side and an admin side. Branding, currency and delivery fee are editable
from **Admin → Store settings** (saved in the database), so the same code can run any shop.

## Features

**Customers** – sign up / log in (email + password), browse and search products, filter by category, set a quantity,
add to cart, tick several items and order only those, saved addresses, place a cash-on-delivery order,
see their orders, cancel until the order is *out for delivery*. The cart is saved in the database, so it
survives logout and works on any device (a guest cart is merged in on login).

**Admin** – dashboard, add / edit / delete products (image upload or URL, stock, extra details such as size or
colour), manage categories, see all orders and move them through
`Placed → Confirmed → Packed → Out for delivery → Delivered` (or cancel while still cancellable), store settings.

**Homepage by category** – with no search or category selected, the home page shows one section per category; admins add categories under **Admin → Categories** or directly in the product form.

**Homepage banner slider** – auto-swiping promo slides, shown edge-to-edge at the top of the home page, managed from
**Admin → Banners** (recommended image size 1920 x 600 px; slide time is set in Store settings).

**Layout** – full-width storefront (up to 1800 px) with a top bar holding the logo, category links, search box and
icon buttons (profile, orders, admin, cart with item count). Search, category and page are kept in the URL
(`/?q=...&category=...&page=...`), so results can be bookmarked and shared. Long lists (shop, admin Products and
Orders) have numbered pagination at the bottom (Prev, 1 … 5 6 7 … 20, Next).

Stock is reduced when an order is placed and returned when it is cancelled. Prices, stock and the delivery fee are
always taken from the database, never from the browser.

## Run it

Requires Node 20+.

```bash
npm run install:all          # installs server + client
```

### Easiest – one click (`start.bat`, Windows)
Double-click `start.bat` (or run it from a terminal). It stops any running copy, starts the API server and the
website, each in its own window ("Shop API", "Shop Website"), waits until the API answers, then opens http://localhost:5173.

```bat
start.bat          :: default = real MongoDB from MONGO_URI in server\.env (e.g. Atlas)
start.bat real     :: same as the default
start.bat local    :: local dev database with demo data (saved in server/.devdata, survives restarts)
start.bat dry      :: only print what it would stop / start (can be combined, e.g. start.bat local dry)
```
`start.bat memory` is still accepted as an alias of `local`. The default mode needs `server\.env` with `MONGO_URI`
(copy `server\.env.example`); the launcher warns if the file is missing. It stops only the windows it opened earlier (marked `SHOP_DEV`) and whatever listens on the API and website ports;
other programs are untouched. The ports (5000 API, 5173 website) are variables at the top of the file.
Run `npm run install:all` once first.

### Option A – try it right now (no database install; same as `start.bat local`)
```bash
npm run dev:memory           # API on :5000 with a local dev MongoDB saved in server/.devdata + demo data (first run only)
npm run dev:client           # in a second terminal -> http://localhost:5173
```
Data is kept between restarts; delete `server/.devdata` to start fresh.

### Option B – real MongoDB (same as plain `start.bat`)
1. Put a connection string in `server/.env` (copy `server/.env.example`):
   - local: `docker compose up -d`, then `MONGO_URI=mongodb://127.0.0.1:27017/shop`
   - Atlas: `mongodb+srv://<user>:<password>@<cluster>/shop` (URL-encode special characters in the password and
     allow your IP in Atlas → Network Access)
2. `npm run dev:server` and `npm run dev:client` → http://localhost:5173
3. Optional sample data: `npm run seed -- --demo` (always adds the samples; `-- --demo-if-empty` adds them only when there are no categories and no products)

The admin account is created on first start from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `server/.env`
(defaults `admin@shop.local` / `Admin@12345` – change them). Admin logs in on the same login page and is sent to `/admin`.

### Single-server build (what you'd deploy)
```bash
npm run build                # builds client/dist
npm start                    # the Node server also serves the built site on :5000
```
Set `NODE_ENV=production` and a long random `JWT_SECRET`; the server refuses to start in production without one.

## Tests
```bash
npm test                     # API tests against an in-memory MongoDB (first run downloads the MongoDB binary)
```
On a network that re-signs HTTPS traffic, run with `NODE_OPTIONS=--use-system-ca` so Node trusts the system certificates.

## Layout
```
server/   Express API  (src/routes, src/models, src/middleware, scripts/, test/)
client/   React app    (src/pages, src/pages/admin, src/context, src/components)
docker-compose.yml     local MongoDB
start.bat              one-click restart of API + website (Windows)
```
Details for each folder: [server](server/README.md) and [client](client/README.md).

## Reusing it for another shop
- Name, tagline, logo, colour, currency symbol, delivery fee: **Admin → Store settings** (defaults in `server/src/config/storeConfig.js`).
- Categories and products are managed in the admin; products accept free-form extra details.
- Payment methods live in `PAYMENT_METHODS` (`server/src/config/storeConfig.js`); only `COD` exists today.
  Adding an online gateway later means a new method plus a payment step in `server/src/routes/orders.js`.

## Before going to AWS
Uploaded images are stored on the server's disk (`server/uploads`). On AWS use a persistent volume or move uploads to S3.
Add HTTPS, and restrict `CLIENT_ORIGIN` if the client is served from a different domain.
