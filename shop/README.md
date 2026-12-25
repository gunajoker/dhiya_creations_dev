# Shop – reusable e-commerce starter (React + Node + MongoDB)

Cash-on-delivery store with a customer side and an admin side. Branding, currency and delivery fee are editable
from **Admin → Store settings** (saved in the database), so the same code can run any shop.

**Using this shop to practise Playwright (or to test it)?** See [TESTING-GUIDE.md](TESTING-GUIDE.md): every page, element, locator and example action in one place. The shop has one shared remote database, so tests create real records there: use clearly named test data and clean up after yourself (see section 0 of the guide).

**Teaching or following the class on the product listing screen?** See [CLASS-GUIDE.md](CLASS-GUIDE.md): a week-by-week class guide for the listing screen, plus an extra screen (the profile page) for web tables, XPath and frames.

**Main URLs** – `/` home and product listing, `/login`, `/cart`, `/checkout`, `/orders`, `/orders/<id>/invoice`, `/addresses`, `/profile`, `/track`, `/contact`, `/admin/*`; `/embed/track` and `/embed/partner` are the pages shown inside the tracking iframes (no header or footer).

## Features

**Customers** – sign up / log in (email + password), browse and search products, filter by category, brand, colour, price, discount and product details, sort the results, set a quantity,
add to cart, tick several items and order only those, saved addresses, place a cash-on-delivery order,
see their orders (after placing an order they land on My orders), cancel until the order is *out for delivery* (with a confirm dialog). The cart is saved in the database, so it
survives logout and works on any device (a guest cart is merged in on login).

**Admin** – dashboard, add / edit / delete products (image upload or URL, stock, brand, MRP with a live discount preview, colour variants, and "Filter details" such as
Collar: Spread), filter and sort the products table (category, brand, stock level, visible / hidden), manage categories, see all orders and move them through
`Placed → Confirmed → Packed → Out for delivery → Delivered` (or cancel while still cancellable), store settings.

**Product listing with filters** – a search, a category, "All products →" on the home page (`/?all=1`) or any filter opens the listing page: filters on the left (Brand, Price slider, Color, Discount range), dropdown chips for the product details (Collar, Fabric ...), a "Sort by" menu, removable applied-filter chips and 20 products per page. Every option and its count come from the database (`GET /api/products/facets`): a brand, colour or filter detail typed in **Admin → Products** (or imported from Excel) shows up as a filter by itself, and an existing spelling is reused, so "blue" is saved as "Blue". The "% OFF" is worked out by the server from MRP and price.

**Delivery date and slot** – at checkout (step "Delivery time") the customer can pick a delivery day (tomorrow up to 30 days ahead) and a time slot (morning, afternoon or evening); both are optional, saved on the order and shown in My orders, the admin order list and the invoice.

**Printable invoice** – each order in My orders has an Invoice link that opens `/orders/<id>/invoice` in a new tab, with a Print / Save as PDF button.

**Excel for products** – **Admin → Products** can export all products to Excel, download a template (header, two example rows and a "How to fill this in" sheet) and import a filled sheet: products are created, or updated when the name already exists (any capitals), missing categories are created, and rows with problems are listed afterwards while the rest are still saved (max 1000 rows, 2 MB). Columns: Name, Description, Price, Stock, Category, Brand, MRP, Colours, Rating, Rating count, Attributes, Image URL, Active (only Name, Price and Category are required).

**Orders export and date filters** – **Admin → Orders** has From / To date pickers (the To day is included) and an Export Excel button that downloads the orders matching the current filters (max 5000 rows).

**Banner ordering** – **Admin → Banners** slides are reordered by drag and drop (or the up / down buttons), and a banner image can be dropped onto an upload zone.

**Contact page** – `/contact` (linked from the footer) shows the address, phone, email, opening hours and an embedded map with an "Open in Google Maps" link; all of it is filled in under **Admin → Store settings → Contact & location**, and the page shows a friendly empty state until then.

**Profile page** – `/profile` (Profile menu → "My profile", login required): change your name and email, change your password (the current one is asked for), and see every order in one sortable "Order history" table with a status filter, a totals row and Track / Invoice / Cancel buttons per order.

**Order tracking** – `/track` (footer link "Track order", login required) and the profile page show an order tracker inside an iframe (`/embed/track`): type one of your own order numbers to see its five delivery steps. Inside it a second, nested iframe (`/embed/partner`) shows the delivery partner's panel with a tracking ID, a "Copy tracking ID" button and the shipment events. Switch it off with **Admin → Store settings → Show order tracking widget**.

**Also a Playwright practice app** – the shop covers many UI-automation topics: radios (payment, time slot), checkboxes (cart, menu), dropdowns, a date picker, drag and drop, file upload and download, alerts and confirm dialogs, a new tab (invoice), iframes (contact map; a same-origin order tracker with a nested iframe), web tables for XPath practice (order history on the profile page), and a REST API secured with JWT. Main controls carry stable `data-testid` attributes, listed in [client/README.md](client/README.md).

**Homepage by category** – with no search, category or filter selected, the home page shows one section per category; admins add categories under **Admin → Categories** or directly in the product form.

**Top menu categories** – only categories with "Show in top menu" ticked (**Admin → Categories**) appear as links in
the top bar, and at most 5 can be on (the API answers 409 beyond that; the page shows "X of 5 slots used"). New
categories join the menu while there is room, otherwise stay out; the others still show as sections on the homepage.

**Homepage banner slider** – auto-swiping promo slides, shown edge-to-edge at the top of the plain home page (not above a product listing), managed from
**Admin → Banners** (recommended image size 1920 x 600 px; slide time is set in Store settings).

**Layout** – full-width storefront (up to 1800 px) with a top bar holding the logo, category links, search box and
icon buttons (profile, orders, admin, cart with item count). Search, category, filters, sort order and page are kept in the URL
(`/?q=...&category=...&brand=...&color=...&minPrice=...&maxPrice=...&discount=...&attr.<Name>=...&sort=...&page=...`), so results can be bookmarked and shared. Long lists (product listing, admin Products and
Orders) have numbered pagination at the bottom (Prev, 1 … 5 6 7 … 20, Next).

Stock is reduced when an order is placed and returned when it is cancelled. Prices, stock and the delivery fee are
always taken from the database, never from the browser.

## Run it

Requires Node 20+ and a remote MongoDB (e.g. a free MongoDB Atlas database). The shop runs only against the
database named by `MONGO_URI` in `server/.env`; there is no local database mode, and the server stops with a clear
message when `MONGO_URI` is missing.

```bash
npm run install:all          # installs server + client
```

### Database (once)
Copy `server/.env.example` to `server/.env` and set `MONGO_URI`, for example
`mongodb+srv://<user>:<password>@<cluster>/shop` (URL-encode special characters in the password and allow your IP in
Atlas → Network Access). Never commit `server/.env`.

### Easiest – one click (`start.bat`, Windows)
Double-click `start.bat` (or run it from a terminal). It stops any running copy, starts the API server and the
website, each in its own window ("Shop API", "Shop Website"), waits until the API answers, then opens http://localhost:5173.

```bat
start.bat          :: starts both, using the MongoDB from MONGO_URI in server\.env
start.bat dry      :: only print what it would stop / start
```
The launcher warns if `server\.env` is missing. It stops only the windows it opened earlier (marked `SHOP_DEV`) and whatever listens on the API and website ports;
other programs are untouched. The ports (5000 API, 5173 website) are variables at the top of the file.
Run `npm run install:all` once first.

### By hand (same as `start.bat`)
1. `npm run dev:server` and, in a second terminal, `npm run dev:client` → http://localhost:5173
2. Optional sample data: `npm run seed -- --demo` (always adds the samples, with pictures; `-- --demo-if-empty` adds them only when there are no categories and no products; `-- --demo-images` only gives existing sample products their pictures; `-- --demo-banners` adds 3 sample homepage slides after any existing banners, skipping titles that already exist, so it is safe to re-run; `-- --demo-catalog` adds 130 demo products (Fashion 90, Electronics 20, Groceries 20) with brands, colours, discounts, ratings and generated pictures, skipping names that already exist; a fresh demo seed adds the slides and the catalogue too)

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
The in-memory MongoDB exists only while the tests run: nothing is stored and the remote database is never touched.
On a network that re-signs HTTPS traffic, run with `NODE_OPTIONS=--use-system-ca` so Node trusts the system certificates.

## Layout
```
server/   Express API  (src/routes, src/models, src/middleware, test/)
client/   React app    (src/pages, src/pages/admin, src/pages/embed, src/context, src/components, src/components/listing, src/lib)
start.bat              one-click restart of API + website (Windows)
TESTING-GUIDE.md       Playwright guide: pages, locators, test ids, API testing
CLASS-GUIDE.md         Week-by-week class guide for the product listing screen, plus the profile page (tables, XPath, frames)
```
Details for each folder: [server](server/README.md) and [client](client/README.md).

## Reusing it for another shop
- Name, tagline, logo, colour, currency symbol, delivery fee: **Admin → Store settings** (defaults in `server/src/config/storeConfig.js`).
- Categories and products are managed in the admin; products accept a brand, colours and free-form "Filter details", and the shop's filters are built from whatever is in the database.
- Payment methods live in `PAYMENT_METHODS` (`server/src/config/storeConfig.js`); only `COD` exists today.
  Adding an online gateway later means a new method plus a payment step in `server/src/routes/orders.js`.

## Before going to AWS
Uploaded images are stored on the server's disk (`server/uploads`). On AWS use a persistent volume or move uploads to S3.
Add HTTPS, and restrict `CLIENT_ORIGIN` if the client is served from a different domain.
