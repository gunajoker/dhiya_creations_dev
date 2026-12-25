[<- Back to parent](../../README.md)

# components

Reusable UI pieces shared by the pages.

| File | Description |
| --- | --- |
| `Common.jsx` | `Protected` route guard, `ProductImage`, `StatusBadge`, `Pagination` (numbered: Prev, page numbers with the current one highlighted, "…" for skipped ranges, Next; used by the product listing and admin Products/Orders), `Qty`, `Modal`, `ErrorMsg` |
| `Navbar.jsx` | Top bar: logo, links for categories marked "show in top menu" (max 5; selected one underlined), search box, icon buttons (profile dropdown with My profile, My orders, Saved addresses, Log out; Orders, Admin for admins, Cart with item-count badge); search and category are kept in the URL, results update as you type on the home page, Enter jumps to results elsewhere; the menu categories load on every page, not only the home page |
| `Icons.jsx` | Inline SVG icon set (no dependency) used by the navbar and slider |
| `BannerSlider.jsx` | Homepage promo slider (edge-to-edge): auto-advances every `bannerIntervalSeconds`; pauses on hover, keyboard focus, hidden tab or pause button; SVG arrows, dots, touch swipe; renders nothing without active banners |
| `AddressForm.jsx` | Address fields form used by checkout and the addresses page |
| `TrackFrame.jsx` | The order tracking `<iframe>` (`#track-frame`, source `/embed/track`) used on the profile and track pages; grows to fit its content and can be pointed at an order number |

Subfolders:
- [admin](admin/README.md) - admin-only components (product Excel tools)
- [listing](listing/README.md) - product listing screen (filters, chips, price slider) and the product card
