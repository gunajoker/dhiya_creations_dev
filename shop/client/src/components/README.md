[<- Back to parent](../../README.md)

# components

Reusable UI pieces shared by the pages.

| File | Description |
| --- | --- |
| `Common.jsx` | `Protected` route guard, `ProductImage`, `StatusBadge`, `Pagination` (numbered: Prev, page numbers with the current one highlighted, "…" for skipped ranges, Next; used by the shop list and admin Products/Orders), `Qty`, `Modal`, `ErrorMsg` |
| `Navbar.jsx` | Top bar: logo, category links (selected one underlined), search box, icon buttons (profile dropdown, Orders, Admin for admins, Cart with item-count badge); search and category are kept in the URL, results update as you type on the home page, Enter jumps to results elsewhere |
| `Icons.jsx` | Inline SVG icon set (no dependency) used by the navbar and slider |
| `BannerSlider.jsx` | Homepage promo slider (edge-to-edge): auto-advances every `bannerIntervalSeconds`; pauses on hover, keyboard focus, hidden tab or pause button; SVG arrows, dots, touch swipe; renders nothing without active banners |
| `AddressForm.jsx` | Address fields form used by checkout and the addresses page |
