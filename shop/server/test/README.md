[<- Back to parent](../README.md)

# test

| File | Description |
| --- | --- |
| `api.test.js` | End-to-end API tests (node:test + supertest) on an in-memory MongoDB: auth and roles, admin products, cart, addresses, ordering, cancel and restock, no overselling, admin lists, settings, homepage banners and the banner slide-time setting, and the per-category homepage products endpoint, the 5-category top menu limit, checkout delivery day and slot, admin order date filters and Excel export, product Excel template / export / import, banner drag-and-drop order, contact settings validation, product brand / colours / MRP validation with the server-computed discount, the product list filters and sort orders, facets, the admin form options, serving the demo SVG pictures, the new Excel columns, the admin-only stock / status filters and stock sort of the products table, profile updates (name, unique email, role cannot be changed), password change, order tracking (own orders only, steps, delivery partner, no personal details), and the order-tracking setting (29 tests) |

Run with `npm test` from `shop/server` (or `shop/`). The first run downloads a MongoDB binary. The in-memory MongoDB exists only while the tests run; the remote database in `MONGO_URI` is never touched.
