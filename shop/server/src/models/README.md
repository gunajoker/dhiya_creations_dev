[<- Back to parent](../README.md)

# models

Mongoose schemas.

| File | Description |
| --- | --- |
| `User.js` | Name, email, password hash, role (`user` / `admin`), saved addresses and the saved cart |
| `Category.js` | Unique category name and `showInMenu` flag (link in the shop's top menu, default false, max 5 on) |
| `Product.js` | Name, description, price, image, category, stock, active flag, `brand`, `colors[]` (max 10), `mrp` (list price, 0 = none, never below the price), `discount` (percent, computed from mrp and price on every save), `rating` (0-5), `ratingCount`, free-form `attributes` (the shop's filter details, e.g. Collar: Spread) |
| `Banner.js` | Homepage promo slide: title, subtitle, image, link URL, active flag, sort order |
| `Order.js` | Order number, user, items and address copied at order time, totals, payment method, optional `deliveryDate` (YYYY-MM-DD) and `deliverySlot`, status and status history |
| `Setting.js` | Key/value store for admin-edited store settings; `getStoreSettings()` merges them over the defaults |
