[<- Back to parent](../../README.md)

# pages

Customer-facing pages, routed in `../App.jsx`. Admin pages are in [admin](admin/README.md).

| File | Description |
| --- | --- |
| `Login.jsx` | One page for log in and sign up (email + password); admins are sent to `/admin` |
| `Shop.jsx` | Home page with nothing selected: an "All products →" link (`/?all=1`) and one section per category (name, count, "View all" link, up to 8 products). With `q`, `category`, `all=1` or any filter (`brand`, `color`, `minPrice`, `maxPrice`, `discount`, `attr.<Name>`) in the URL it shows the product listing from [components/listing](../components/listing/README.md) |
| `Cart.jsx` | Cart with quantity edits, tick several items, totals; goes to checkout (login required) |
| `Checkout.jsx` | Pick or add a delivery address, choose a "Delivery time" (native date picker, tomorrow up to the shop's maximum, plus a time-slot radio group; both optional), choose payment (radio) and place the cash-on-delivery order; afterwards the shopper lands on My orders |
| `Orders.jsx` | My orders with status and delivery preference; Invoice link (opens in a new tab); cancel until out for delivery, after a confirm dialog |
| `Invoice.jsx` | Printable invoice for one order (route `/orders/:id/invoice`) with a Print / Save as PDF button |
| `Contact.jsx` | Contact page (route `/contact`, linked from the footer): address, phone, email, opening hours, map iframe and an "Open in Google Maps" link; shows an empty state when the admin has not filled in any details |
| `Addresses.jsx` | Manage saved addresses (add, edit, delete, set default) |
| `checkout-delivery.css` | Styles for the delivery-time step and payment options of `Checkout.jsx` |
| `invoice.css` | Invoice layout, including the print styles |
| `contact.css` | Styles for the Contact page |
| `listing.css` | Styles for the product listing (filters sidebar, top bar, applied chips, grid) and the product card extras; imported by `components/listing` |

## Toast messages

Customer pages show short toast notifications (via `useToast()` from `../context/ToastContext.jsx`) for user actions and their failures, such as add to cart, placing an order, cancelling an order, saving addresses, and login/logout.
