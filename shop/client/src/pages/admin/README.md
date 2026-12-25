[<- Back to parent](../README.md)

# admin

Admin pages under `/admin` (admin login required).

| File | Description |
| --- | --- |
| `AdminLayout.jsx` | Sidebar navigation and the outlet for the pages below |
| `Dashboard.jsx` | Counts (new and total orders, products, customers), cash collected, low-stock list |
| `Products.jsx` | Add, edit, delete and hide products; image upload or URL; Brand, MRP with a live "% off" preview, Colours chip input (up to 10) and "Filter details" (e.g. Collar: Spread), all with suggestions from `GET /api/products/options`; Brand column in the table; filter row under the search box (category, brand, stock, status, sort, "Clear filters", product count); "+ New category" in the form adds a category inline and selects it; Export Excel / Template / Import Excel toolbar with a result dialog (from `components/admin/ProductSheetTools.jsx`) |
| `Categories.jsx` | Add, rename, delete categories; "Show in top menu" checkbox per category with an "X of 5 slots used" counter (unticked boxes are locked when 5 are in the menu) |
| `AdminOrders.jsx` | All orders with status filter, search and From / To date pickers; Export Excel of the filtered orders; delivery-preference pill per order; move orders forward or cancel |
| `Banners.jsx` | Add, edit, delete and hide homepage banner slides (route `/admin/banners`); drag-and-drop reordering (plus up / down buttons) and a drag-and-drop image upload zone, or an image URL; link (no numeric display-order field any more) |
| `StoreSettings.jsx` | Store name, tagline, logo, colour, currency symbol, delivery fee, banner slide time, support text, and the "Contact & location" section (phone, email, address, opening hours, map embed URL) and the "Show order tracking widget" checkbox; the form waits until the settings have loaded |
| `orders-tools.css` | Styles for the date filters and Export button on `AdminOrders.jsx` and the "Contact & location" group on `StoreSettings.jsx` |
| `product-form.css` | Styles for the product form extras on `Products.jsx` (MRP note and discount preview, colour chips, struck-through MRP in the table) and the filter row above the table |
| `banners-dnd.css` | Styles for banner drag-and-drop (rows, handle, drop zone) |

## Toast messages

Admin pages show short toast notifications (via `useToast()` from `../../context/ToastContext.jsx`) when products, categories, order statuses or store settings are saved or deleted, and when those actions fail.
