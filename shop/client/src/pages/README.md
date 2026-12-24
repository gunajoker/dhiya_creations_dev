[<- Back to parent](../../README.md)

# pages

Customer-facing pages, routed in `../App.jsx`. Admin pages are in [admin](admin/README.md).

| File | Description |
| --- | --- |
| `Login.jsx` | One page for log in and sign up (email + password); admins are sent to `/admin` |
| `Shop.jsx` | Home page with no search or category: one section per category (name, count, "View all" link, up to 8 products). With `q` or `category` (and `page`) in the URL it shows the flat list with item count, 18 per page; quantity picker and add to cart. The header menu lists every category, even empty ones |
| `Cart.jsx` | Cart with quantity edits, tick several items, totals; goes to checkout (login required) |
| `Checkout.jsx` | Pick or add a delivery address and place the cash-on-delivery order |
| `Orders.jsx` | My orders with status; cancel until out for delivery |
| `Addresses.jsx` | Manage saved addresses (add, edit, delete, set default) |

## Toast messages

Customer pages show short toast notifications (via `useToast()` from `../context/ToastContext.jsx`) for user actions and their failures, such as add to cart, placing an order, cancelling an order, saving addresses, and login/logout.
