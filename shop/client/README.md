[<- Back to parent](../README.md)

# client

React 19 + Vite storefront and admin UI. In dev, Vite (port 5173) proxies `/api` and `/uploads` to the API on port 5000. `npm run build` outputs `dist/`, which the Node server can serve.

| Path | Description |
| --- | --- |
| `index.html`, `vite.config.js`, `package.json` | Vite entry page (with an inline emoji favicon, so no `/favicon.ico` is requested), dev proxy config, dependencies and scripts |
| `src/main.jsx` | Mounts the app inside the router and the Toast, Settings, Auth and Cart providers (in that order, Toast outermost) |
| `src/App.jsx` | Route table (shop, login, cart, checkout, orders, `/orders/:id/invoice`, `/contact`, addresses, `/profile`, `/track`, `/admin/*`) and footer (with a Contact link and, when order tracking is on, a "Track order" link); `/embed/track` and `/embed/partner` (the pages inside the tracking iframes) render without navbar, banner or footer; renders the banner slider edge-to-edge only on the plain home page (`/` with no query string, so not above a product listing); shop and admin use the full width (max 1800px), cart/checkout/orders/addresses a 1200px column |
| `src/lib/api.js` | `fetch` wrapper: adds the login token, throws readable errors (with the HTTP status as `err.status`; `quiet: true` keeps a 401 from logging the shopper out), `imageSrc` helper, `download()` for authenticated file downloads (Excel exports) |
| `src/lib/format.js` | Status labels and flow, date and address formatting |
| `src/styles.css` | Global styles; page-specific CSS files sit next to the page or component that imports them |

Subfolders:
- [src/pages](src/pages/README.md) - customer pages
- [src/pages/admin](src/pages/admin/README.md) - admin pages
- [src/pages/embed](src/pages/embed/README.md) - pages shown inside the order tracking iframes
- [src/context](src/context/README.md) - shared state
- [src/components](src/components/README.md) - reusable components
- [src/components/admin](src/components/admin/README.md) - admin-only components
- [src/components/listing](src/components/listing/README.md) - product listing screen and product card
- [src/lib](src/lib/README.md) - API and formatting helpers

## Test ids for automation (`data-testid`)

Main controls have stable `data-testid` attributes (the shop doubles as a Playwright practice app).

| Area | Test ids |
| --- | --- |
| Checkout | `delivery-date`, `delivery-slot-<id>` (`morning`, `afternoon`, `evening`; `delivery-slot-none` for no preference), `payment-cod`, `delivery-summary`, `place-order` |
| My orders | `order-card`, `invoice-link`, `cancel-order` |
| Invoice | `invoice`, `print-invoice`, `invoice-total` |
| Profile page | `profile-page`, `profile-form`, `password-form`, `history-status`, `order-history`, `track-frame` (the tracking iframe) |
| Track page | `track-page`, `track-frame` |
| Inside the tracking iframe (`/embed/track`) | `track-widget`, `track-steps`, `partner-frame` (the nested iframe) |
| Inside the nested iframe (`/embed/partner`) | `partner-widget`, `partner-events` |
| Admin orders | `orders-from`, `orders-to`, `orders-clear-dates`, `export-orders`, `order-delivery` |
| Product listing | `plp`, `sort-select`, `filters`, `product-card` and the rest: see [src/components/listing](src/components/listing/README.md) |
| Admin products | `export-products`, `download-template`, `import-products`, `import-products-input`, `import-result`, `discount-preview`, `colour-chip`; table filter row: `product-filters`, `filter-category`, `filter-brand` (a select here; the shop listing has a fieldset with the same id), `filter-stock`, `filter-status`, `sort-products`, `clear-filters`, `product-count` |
| Admin banners | `banner-row`, `banner-handle`, `banner-up`, `banner-down`, `banner-dropzone`, `banner-file-input` |
| Admin store settings | `settings-phone`, `settings-email`, `settings-address`, `settings-hours`, `settings-map-url` |
| Contact page | `contact-page`, `contact-address`, `contact-phone`, `contact-email`, `contact-hours`, `contact-map`, `contact-maps-link`, `contact-empty` |

The profile and tracking pages also carry plain ids, classes and `data-*` attributes for XPath practice (for example `#order-history`, `tr[data-order]`, `td.col-status`, `button[data-action]`, `#track-steps`, `#partner-tracking-id`); the full list is in [TESTING-GUIDE.md](../TESTING-GUIDE.md), sections 3.17 and 3.18.
