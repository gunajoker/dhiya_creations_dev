[<- Back to parent](../README.md)

# listing components

The product listing screen (search results, one category, or all products) and the product card. Rendered by `../../pages/Shop.jsx`; styles are in `../../pages/listing.css`. Every filter option comes from `GET /api/products/facets`, and all state (filters, sort, page) lives in the address bar.

| File | Description |
| --- | --- |
| `ProductListing.jsx` | The listing page: breadcrumb, title and item count, filters sidebar, attribute chips, "Sort by" dropdown, applied-filter chips, grid of 20 cards per page with pagination |
| `FiltersSidebar.jsx` | Left column: Brand (checkboxes, search box, "+ N more"), Price slider, Color (checkboxes with swatches), Discount range (radios), CLEAR ALL; exports `withSelected()` |
| `PriceSlider.jsx` | Two-handle price slider made of two native range inputs; reports the range when a handle is released |
| `AttributeChips.jsx` | Top bar: one dropdown chip per filter detail (Collar, Fabric ...) with checkboxes and counts; "+ N more" after the first 6 |
| `ProductCard.jsx` | One product tile (home sections and listing): picture, rating badge, brand, name, price, struck-through MRP, "% OFF", stock note, quantity and Add to cart |
| `format.js` | Helpers: `compactCount` (51600 -> "51.6k"), `wholeMoney`, `priceRangeText`, `discountText`, `swatchColor` (colour name -> CSS colour) |

## Test ids (`data-testid`)

| Area | Test ids |
| --- | --- |
| Page | `plp`, `plp-title`, `plp-count`, `sort-select`, `filters-toggle`, `applied-filters`, `applied-chip` |
| Sidebar | `filters`, `clear-all`, `filter-brand`, `brand-search`, `brand-more`, `filter-price`, `price-min`, `price-max`, `price-label`, `filter-color`, `color-more`, `filter-discount` |
| Attribute chips | `attr-chip-<Name>`, `attr-menu-<Name>`, `attr-more` |
| Card | `product-card`, `card-brand`, `card-rating`, `card-price`, `card-mrp`, `card-discount` |
