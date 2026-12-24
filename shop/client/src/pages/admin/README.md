[<- Back to parent](../README.md)

# admin

Admin pages under `/admin` (admin login required).

| File | Description |
| --- | --- |
| `AdminLayout.jsx` | Sidebar navigation and the outlet for the pages below |
| `Dashboard.jsx` | Counts (new and total orders, products, customers), cash collected, low-stock list |
| `Products.jsx` | Add, edit, delete and hide products; image upload or URL; extra details such as size or colour; "+ New category" in the form adds a category inline and selects it |
| `Categories.jsx` | Add, rename, delete categories |
| `AdminOrders.jsx` | All orders with status filter and search; move orders forward or cancel |
| `Banners.jsx` | Add, edit, delete and hide homepage banner slides (route `/admin/banners`); image upload or URL, link, order |
| `StoreSettings.jsx` | Store name, tagline, logo, colour, currency symbol, delivery fee, banner slide time, support text |

## Toast messages

Admin pages show short toast notifications (via `useToast()` from `../../context/ToastContext.jsx`) when products, categories, order statuses or store settings are saved or deleted, and when those actions fail.
