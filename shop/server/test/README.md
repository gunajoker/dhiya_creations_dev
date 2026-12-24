[<- Back to parent](../README.md)

# test

| File | Description |
| --- | --- |
| `api.test.js` | End-to-end API tests (node:test + supertest) on an in-memory MongoDB: auth and roles, admin products, cart, addresses, ordering, cancel and restock, no overselling, admin lists, settings, homepage banners and the banner slide-time setting, and the per-category homepage products endpoint (12 tests) |

Run with `npm test` from `shop/server` (or `shop/`). The first run downloads a MongoDB binary.
