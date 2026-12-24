[<- Back to parent](../README.md)

# routes

Express routers, mounted in `../app.js` under `/api/<name>`.

| File | Description |
| --- | --- |
| `auth.js` | `register`, `login` (rate limited), `me`; new accounts are always role `user` |
| `settings.js` | `GET` public store settings; `PUT` (admin) name, colour, currency, delivery fee, banner slide time (2-30 s), etc. |
| `banners.js` | Homepage promo slides: public `GET` (active only, ordered); admin list, create, edit, delete with image upload or https URL, link must start with `http://`, `https://` or `/`, max 20 |
| `categories.js` | List (public); create, rename, delete (admin, delete blocked while products use it) |
| `products.js` | Public list with search, category filter and paging; public `GET /home?perCategory=8` (1-24) returns one section per category (newest visible products + total, sorted by name, empty categories left out); admin create, edit, delete with image upload or URL |
| `cart.js` | Per-user cart stored in the database: get and replace (`PUT`) |
| `addresses.js` | Saved addresses (max 10): list, add, edit, delete, default; exports `readAddress` used at checkout |
| `orders.js` | Place a COD order (server-side prices and stock), my orders, cancel until out for delivery; admin list and status update |
| `admin.js` | `GET /api/admin/stats` for the dashboard (counts, delivered revenue, low stock) |
