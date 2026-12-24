[<- Back to parent](../README.md)

# models

Mongoose schemas.

| File | Description |
| --- | --- |
| `User.js` | Name, email, password hash, role (`user` / `admin`), saved addresses and the saved cart |
| `Category.js` | Unique category name |
| `Product.js` | Name, description, price, image, category, stock, active flag, free-form `attributes` (size, colour, brand ...) |
| `Banner.js` | Homepage promo slide: title, subtitle, image, link URL, active flag, sort order |
| `Order.js` | Order number, user, items and address copied at order time, totals, payment method, status and status history |
| `Setting.js` | Key/value store for admin-edited store settings; `getStoreSettings()` merges them over the defaults |
