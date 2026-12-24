[<- Back to parent](../README.md)

# client

React 19 + Vite storefront and admin UI. In dev, Vite (port 5173) proxies `/api` and `/uploads` to the API on port 5000. `npm run build` outputs `dist/`, which the Node server can serve.

| Path | Description |
| --- | --- |
| `index.html`, `vite.config.js`, `package.json` | Vite entry page, dev proxy config, dependencies and scripts |
| `src/main.jsx` | Mounts the app inside the router and the Toast, Settings, Auth and Cart providers (in that order, Toast outermost) |
| `src/App.jsx` | Route table (shop, login, cart, checkout, orders, addresses, `/admin/*`) and footer; renders the banner slider edge-to-edge on the home route only; shop and admin use the full width (max 1800px), cart/checkout/orders/addresses a 1200px column |
| `src/lib/api.js` | `fetch` wrapper: adds the login token, throws readable errors, `imageSrc` helper |
| `src/lib/format.js` | Status labels and flow, date and address formatting |
| `src/styles.css` | All styles |

Subfolders:
- [src/pages](src/pages/README.md) - customer pages
- [src/pages/admin](src/pages/admin/README.md) - admin pages
- [src/context](src/context/README.md) - shared state
- [src/components](src/components/README.md) - reusable components
