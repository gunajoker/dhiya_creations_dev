# Test automation guide

This shop is built to be tested. Every screen below lists **what you can test, on which element, and how to find it**
(Playwright + TypeScript examples; the ideas carry over to Selenium, Cypress and others).

- **Looking for a skill?** Use [section 1](#1-where-do-i-practise-what).
- **Need a locator quickly?** Use the [test-id cheat sheet](#2-test-id-cheat-sheet).
- **Following the 10-week syllabus?** Use [section 6](#6-syllabus-map-week-by-week). For a week-by-week walkthrough of one screen (the product listing), see [CLASS-GUIDE.md](CLASS-GUIDE.md).

---

## 0. Before you start

| What | Value |
|---|---|
| Start everything | `start.bat`. It first stops whatever is already running on ports 5000 and 5173 |
| Database | The shop's one shared remote database, named by `MONGO_URI` in `server\.env`. There is no separate practice database (see the note below) |
| Website | http://localhost:5173 |
| API | http://localhost:5000/api (health check: `GET /api/health`) |
| Admin login | `admin@shop.local` / `Admin@12345` (the demo admin; change it for a real shop) |
| Customer login | There is no built-in customer. Use the **Sign up** tab, or `POST /api/auth/register` |
| Demo data | `npm run seed -- --demo` in `server\` (run once per database) creates 3 categories (Fashion, Electronics, Groceries), about 138 products with pictures (8 originals + a 130-product catalogue with brands, colours, MRP/discounts and ratings) and 3 banners |
| Reset | There is no reset: nothing is wiped by deleting a folder. Remove the records your tests created |

> **Note: your tests write to the shared database.**
> Tests create real records there (orders, products, addresses), and everyone using the same database sees them.
> Use clearly named test data (e.g. names starting with `TEST`), clean up what you create, and do not delete or edit
> products you did not create. For a private copy, point `MONGO_URI` in `server\.env` at your own free MongoDB Atlas
> database and run `npm run seed -- --demo` in `server\` once.

**Things that will trip up your tests**

- **Login is rate limited:** 50 login/sign-up attempts per 15 minutes per IP. Many tests logging in through the UI will hit
  `Too many attempts, try again in a few minutes`. Log in once through the API and reuse the token (see [section 5](#5-api-testing)).
- **Toasts disappear:** success/info messages vanish after about 3.5 s, errors after about 6 s. Assert them straight after the action.
- **The account menu opens on hover** with a mouse and on click with touch or keyboard.
- **Delivery date rules** change with today's date (earliest tomorrow, latest 30 days ahead): never hard-code a date. Compute it.
- **Order numbers are random** (`ORD-XXXX...`). Read them from the page or the API.
- **Use unique names** for products and categories you create (e.g. `Mug ${Date.now()}`) so reruns and parallel workers don't collide.

---

## 1. Where do I practise what?

| Skill | Best place | Section |
|---|---|---|
| Text boxes, fill, clear, validation messages | Login, Address form, Product form | [3.2](#32-login-and-sign-up), [3.9](#39-saved-addresses-needs-login) |
| Locators: role, label, text, placeholder, test id | Everywhere | [2](#2-test-id-cheat-sheet) |
| Dropdown / `<select>` | Admin Orders status filter, product category, admin products filter row, listing "Sort by" | [3.15](#315-admin-orders), [3.12](#312-admin-products), [3.4](#34-search-and-category-results) |
| Radio buttons | Checkout: address, time slot, payment; listing Discount range | [3.6](#36-checkout-needs-login), [3.4](#34-search-and-category-results) |
| Checkboxes | Cart item selection, "Select all", Admin "Show in top menu", listing Brand / Color filters | [3.5](#35-cart), [3.13](#313-admin-categories), [3.4](#34-search-and-category-results) |
| Slider / `<input type="range">` | Listing price filter | [3.4](#34-search-and-category-results) |
| Date picker | Checkout delivery date, Admin Orders From/To | [3.6](#36-checkout-needs-login), [3.15](#315-admin-orders) |
| Drag and drop | Admin Banners: reorder rows, drop an image | [3.14](#314-admin-banners) |
| Alerts / confirm dialogs | Cancel order, delete product/category/address | [4](#4-cross-cutting-behaviours) |
| Toast notifications | Every action | [4](#4-cross-cutting-behaviours) |
| New tab / new window | Order → Invoice, Contact → Open in Google Maps | [3.7](#37-my-orders-needs-login), [3.10](#310-contact-page) |
| File upload | Product image, banner image, Excel import | [3.12](#312-admin-products), [3.14](#314-admin-banners) |
| File download + reading Excel | Export products/orders, template | [3.12](#312-admin-products), [3.15](#315-admin-orders) |
| Web tables | Admin products, orders, invoice items | [3.12](#312-admin-products), [3.15](#315-admin-orders) |
| Pagination | Shop results (20 per page), admin lists (15 per page) | [3.4](#34-search-and-category-results) |
| Carousel / timers / hover / focus | Homepage banner slider | [3.3](#33-home-page) |
| iframe | Contact page map | [3.10](#310-contact-page) |
| Print layout / PDF | Invoice | [3.8](#38-invoice-needs-login) |
| Responsive / mobile emulation | Every page | [4](#4-cross-cutting-behaviours) |
| Accessibility (axe-core) | Every page (landmarks, labels, roles) | [4](#4-cross-cutting-behaviours) |
| REST API: GET/POST/PUT/PATCH/DELETE, tokens, status codes | `/api/...` | [5](#5-api-testing) |
| Mocking and blocking requests | Any page that calls the API | [5](#5-api-testing) |
| Auth: storage state, role-based access | Admin pages vs. customer pages | [3.11](#311-admin-area-in-general), [5](#5-api-testing) |
| Visual comparison | Home, Contact, Invoice | [4](#4-cross-cutting-behaviours) |

---

## 2. Test-id cheat sheet

Elements below have a stable `data-testid`. Everything else can be found by role, label or text (shown in the page tables).
Playwright: `page.getByTestId('delivery-date')`.

| Where | Test ids |
|---|---|
| Product listing: page | `plp`, `plp-title`, `plp-count`, `sort-select`, `filters-toggle`, `applied-filters`, `applied-chip` |
| Product listing: filters sidebar | `filters`, `clear-all`, `filter-brand`, `brand-search`, `brand-more`, `filter-price`, `price-min`, `price-max`, `price-label`, `filter-color`, `color-more`, `filter-discount` |
| Product listing: detail chips | `attr-chip-<Name>`, `attr-menu-<Name>` (e.g. `attr-chip-Collar`), `attr-more` |
| Product card (home and listing) | `product-card`, `card-brand`, `card-rating`, `card-price`, `card-mrp`, `card-discount` |
| Checkout | `delivery-date`, `delivery-slot-none`, `delivery-slot-morning`, `delivery-slot-afternoon`, `delivery-slot-evening`, `delivery-summary`, `payment-cod`, `place-order` |
| My orders | `order-card`, `invoice-link`, `cancel-order` |
| Invoice | `invoice`, `invoice-total`, `print-invoice` |
| Contact | `contact-page`, `contact-address`, `contact-phone`, `contact-email`, `contact-hours`, `contact-map`, `contact-maps-link`, `contact-empty` |
| Admin → Products | `export-products`, `download-template`, `import-products`, `import-products-input`, `import-result`; product form: `discount-preview`, `colour-chip`; table filter row: `product-filters`, `filter-category`, `filter-brand`, `filter-stock`, `filter-status`, `sort-products`, `clear-filters`, `product-count` |
| Admin → Banners | `banner-row`, `banner-handle`, `banner-up`, `banner-down`, `banner-dropzone`, `banner-file-input` |
| Admin → Orders | `orders-from`, `orders-to`, `orders-clear-dates`, `export-orders`, `order-delivery` |
| Admin → Store settings | `settings-phone`, `settings-email`, `settings-address`, `settings-hours`, `settings-map-url` |

> **`filter-brand` exists twice, on different pages:** on the shop listing it is a `<fieldset>` of checkboxes, on
> Admin → Products it is a `<select>`. A test only ever sees one of them, but a shared page object must not mix them up.

---

## 3. Page by page

Each table reads: **Element** → **how to find it** → **what to test**.

### 3.1 Header and footer (every page)

| Element | Locator | What to test |
|---|---|---|
| Logo / store name | `page.locator('.brand')` | Click goes to `/`; shows the store name and logo from Store settings |
| Category menu | `page.getByRole('navigation', { name: 'Categories' })` | Only categories ticked in Admin → Categories appear (max 5), plus "All". Click filters the home page. The active one is highlighted |
| Search box | `page.getByPlaceholder('Search for products')` | On the home page: results update as you type (about 350 ms delay) and the URL gets `?q=`. On other pages: press Enter to search |
| Account menu | `page.getByRole('button', { name: /Account\|Profile/ })` | Hover (mouse) or click opens it. Logged out: "Log in / Sign up". Logged in: "My orders", "Saved addresses", "Admin panel" (admins only), "Log out" (`getByRole('menuitem', { name: 'Log out' })`) |
| Orders / Admin icons | `getByRole('link', { name: 'Orders' })` | Visible only when logged in (Admin only for admins) |
| Cart | `getByRole('link', { name: /^Cart, \d+ items$/ })` | The count badge follows add/remove; works for guests too |
| Footer "Contact" link | `page.locator('.footer').getByRole('link', { name: 'Contact' })` | Opens `/contact` |

### 3.2 Login and sign up

URL: `/login`

| Element | Locator | What to test |
|---|---|---|
| Tabs "Log in" / "Sign up" | `getByRole('tab', { name: 'Sign up' })` | Switching shows/hides the Name field; `aria-selected` changes; errors are cleared |
| Name | `getByLabel('Name')` (sign-up only) | Required |
| Email | `getByLabel('Email')` | Required, browser email validation |
| Password | `getByLabel('Password')` | Required; sign-up needs at least 6 characters |
| Submit | `getByRole('button', { name: 'Log in' })` / `'Create account'` | Wrong password shows `Incorrect email or password` (`getByRole('alert')`). Duplicate email shows `An account with this email already exists`. Success shows a toast `Welcome back, <first name>` and redirects: admins → `/admin`, customers → `/` (or back to where they came from) |
| Protected pages | open `/checkout`, `/orders`, `/addresses` logged out | Redirects to `/login`; after login you are sent back |
| Already logged in | open `/login` | Redirects away |

```ts
await page.goto('/login');
await page.getByLabel('Email').fill('admin@shop.local');
await page.getByLabel('Password').fill('Admin@12345');
await page.getByRole('button', { name: 'Log in' }).click();
await expect(page).toHaveURL(/\/admin$/);
await expect(page.getByRole('status')).toContainText('Welcome back');
```

### 3.3 Home page

URL: `/`

**Banner slider** (top of the page, full width; only on the plain home page `/`, not above a product listing)

| Element | Locator | What to test |
|---|---|---|
| Slider | `page.getByLabel('Promotions')` | Exists only when there are active banners, and only on `/` with no query string: it is gone on `/?q=...`, `/?category=...`, `/?all=1` |
| A slide | `getByRole('group', { name: '2 of 4' })` | Only the visible slide is not `aria-hidden` |
| Dots | `getByRole('button', { name: 'Show banner 3' })` | Click jumps to that slide; the current dot has `aria-current="true"` |
| Next / Previous | `getByRole('button', { name: 'Next banner' })` | Wraps around at the ends |
| Pause / Play | `getByRole('button', { name: 'Pause slideshow' })` | Label flips to "Play slideshow" and the slider stops |
| Auto-advance | wait about the "Banner slide time" (default 5 s) | Moves on by itself; **pauses** on hover, on keyboard focus and when the tab is hidden |
| Slide click | click a slide | Internal link (`/?category=...`) opens in the same tab; an `https://` link opens a **new tab** |
| Touch swipe | `page.touchscreen` / mobile emulation | Swipe left/right changes slide |

**Category sections** (when no search/category is chosen)

| Element | Locator | What to test |
|---|---|---|
| Section | `page.getByRole('region', { name: 'Electronics' })` | One section per category that has visible products, in A-Z order; empty or all-hidden categories are not shown |
| "N items" | text in the section header | Matches the real count |
| "View all →" | `getByRole('link', { name: /View all/ })` | Opens `/?category=<id>` (the listing, [3.4](#34-search-and-category-results)) |
| "All products →" | `getByRole('link', { name: /All products/ })` | Opens `/?all=1`: the listing with every visible product |

**Product card** (also used in results)

| Element | Locator | What to test |
|---|---|---|
| Card | `page.locator('article', { hasText: 'Wireless Mouse' })` or `getByTestId('product-card').filter({ hasText: 'Wireless Mouse' })` | Name, price (currency symbol from Store settings). On the home page also the description and details line; on the listing these are left out |
| Brand | `card.getByTestId('card-brand')` | Shown when the product has a brand; otherwise the category name is shown instead |
| Price, MRP, discount | `card.getByTestId('card-price')`, `'card-mrp'`, `'card-discount'` | MRP is struck through and `(30% OFF)` appears only when MRP is higher than the price; the percentage matches `round((MRP - price) / MRP * 100)` |
| Rating badge | `card.getByTestId('card-rating')` | Only for rated products, e.g. `4.3 ★ \| 51.6k`; `title` reads `Rated 4.3 out of 5` |
| Quantity `+` / `−` | `card.getByRole('button', { name: 'Increase quantity' })` | `−` disabled at 1; `+` disabled at `min(99, stock)` |
| Add to cart | `card.getByRole('button', { name: 'Add to cart' })` | Toast `Added 2 × Wireless Mouse to cart`; the button shows `Added ✓` for about 1 s; the cart badge goes up; quantity resets to 1 |
| Low stock | text `Only 3 left` | Shown when stock is 5 or fewer |
| Out of stock | text `Out of stock` | No quantity box and no Add button |

```ts
const card = page.locator('article', { hasText: 'Wireless Mouse' });
await card.getByRole('button', { name: 'Increase quantity' }).click();
await card.getByRole('button', { name: 'Add to cart' }).click();
await expect(page.getByRole('status')).toContainText('Added 2 × Wireless Mouse to cart');
await expect(page.getByRole('link', { name: /Cart, 2 items/ })).toBeVisible();
```

### 3.4 Search and category results

URL: `/?q=...&category=...&brand=...&color=...&minPrice=...&maxPrice=...&discount=...&attr.<Name>=...&sort=...&page=...`, or `/?all=1` for every product.

A search word, a category, `all=1` or any filter opens the **product listing** (`getByTestId('plp')`). There is no
banner slider on this page. Everything selected lives in the URL, so Back, reload and a shared link keep the filters.

| Element | Locator | What to test |
|---|---|---|
| Heading | `getByRole('heading', { level: 1 })` or `getByTestId('plp-title')` | `Results for "mouse"`, or the category name, or `All products` |
| Item count | `getByTestId('plp-count')`, text `12 items` | Matches the API total; changes with every filter |
| Breadcrumb | `getByRole('navigation', { name: 'Breadcrumb' })` | `Home` plus the category / `Search` / `All products`; the last link has `aria-current="page"` |
| No results | text `No products found for "xyz"` | Friendly empty state; with filters on it also has a `Clear all filters` button |
| Pagination | `page.getByRole('navigation', { name: 'Pagination' })` | **20 products per page.** Buttons: `‹ Prev`, `Page 2` (`aria-current="page"` on the current one), `Next ›`; `…` appears for long lists; Prev/Next disabled at the ends; the page lives in the URL, so Back works. Changing a filter or the sort goes back to page 1 |

> Pagination shows with more than 20 results. The demo data has about 138 products, so `/?all=1` has about 7 pages.

**Filters, sorting and chips** (every option and its count comes from the database through `GET /api/products/facets`)

| Element | Locator | What to test |
|---|---|---|
| Filters sidebar | `getByTestId('filters')` (an `<aside>`: `getByRole('complementary', { name: 'Filters' })`) | Groups appear only when the results have something to offer (e.g. no Color group when no product has a colour) |
| Brand (checkboxes) | `getByTestId('filter-brand').getByRole('checkbox', { name: /Roadster/ })` | The label includes the count, e.g. `Roadster (12)`, so use a regex. Several brands can be ticked; the URL gets `brand=` once per brand |
| Brand search | `getByRole('button', { name: 'Search brands' })`, then `getByTestId('brand-search')` | Narrows the brand list as you type; `No match` when nothing fits; Escape closes it |
| "+ N more" | `getByTestId('brand-more')` (after 8 brands), `getByTestId('color-more')` (after 7 colours) | Expands the list; the label flips to `Show less`; `aria-expanded` changes |
| Price slider | `getByTestId('price-min')` / `getByTestId('price-max')` (`getByRole('slider', { name: 'Minimum price' })`) | Two `<input type="range">`: `fill('500')` or focus + arrow keys. The minimum cannot pass the maximum. `getByTestId('price-label')` shows the range. The results reload about 300 ms after the last change (on release when dragging); the URL gets `minPrice` and `maxPrice` |
| Color (checkboxes) | `getByTestId('filter-color').getByRole('checkbox', { name: /Blue/ })` | Same as Brand, with a colour swatch; URL `color=` |
| Discount range (radios) | `getByTestId('filter-discount').getByRole('radio', { name: '30% and above' })` | One at a time; steps 10 / 20 / 30 / 40 %, only those with results; URL `discount=30` |
| Detail chips | `getByTestId('attr-chip-Collar')` → panel `getByTestId('attr-menu-Collar')` (`getByRole('group', { name: 'Collar' })`) | One dropdown chip per "Filter detail" in the database. Click opens checkboxes with counts (`aria-expanded`); Escape or a click outside closes it; the chip shows how many are picked; URL `attr.Collar=Spread`. `getByTestId('attr-more')` shows the chips after the first 6 |
| Sort by (dropdown) | `getByTestId('sort-select')` or `getByLabel('Sort by')` → `selectOption('price_asc')` | Values `recommended`, `new`, `price_asc`, `price_desc`, `discount`, `rating`. Assert the order of `card-price`; the URL gets `sort=` (not for `recommended`) |
| Applied-filter chips | `getByTestId('applied-chip')` inside `getByTestId('applied-filters')` (`getByRole('list', { name: 'Applied filters' })`) | One chip per filter, in the order brand, colour, price, discount, details (e.g. `Collar: Spread`). `getByRole('button', { name: 'Remove filter Roadster' })` removes just that one |
| CLEAR ALL | `getByTestId('clear-all')` | Only shown with a filter on; removes every filter but keeps the search word, category and sort |
| Filters button (small screens) | `getByTestId('filters-toggle')` | Opens/closes the sidebar on narrow screens (`aria-expanded`); shows the number of applied filters |
| Product cards | `getByTestId('product-card')` | At most 20 per page; see the card table in [3.3](#33-home-page). The grid has `aria-busy="true"` while reloading |

```ts
await page.goto('/?all=1');
await page.getByTestId('filter-brand').getByRole('checkbox').first().check();
await expect(page).toHaveURL(/brand=/);
await expect(page.getByTestId('applied-chip')).toHaveCount(1);
await page.getByTestId('sort-select').selectOption('price_asc');
await page.getByTestId('clear-all').click();
await expect(page.getByTestId('applied-filters')).toHaveCount(0);
```

> The week-by-week walkthrough of this one screen (test cases, locators, assertions, page objects, API and mocking)
> is in [CLASS-GUIDE.md](CLASS-GUIDE.md).

### 3.5 Cart

URL: `/cart`

Guests can use the cart (kept in the browser). Logged-in carts are saved on the server and survive logout; a guest cart is merged on login.

| Element | Locator | What to test |
|---|---|---|
| Item checkbox | `getByRole('checkbox', { name: 'Select Wireless Mouse' })` | Only ticked items are ordered; unticked items stay in the cart |
| Select all | `getByLabel('Select all')` | Ticks/unticks everything; becomes ticked when all are ticked |
| Quantity `+` / `−` | `getByRole('button', { name: 'Increase quantity' })` | Line total and summary update; at the limit a toast says `Maximum available quantity reached for ...` |
| Remove | `getByRole('button', { name: 'Remove' })` | Toast `Removed ... from cart`; the empty cart shows `Your cart is empty` |
| Out-of-stock row | dimmed row, text `Out of stock - can't be ordered` | Cannot be ordered; excluded from totals |
| Summary | `Order summary` card | Items count, Delivery (`Free` or the fee), Total. Recalculates when ticking/unticking |
| Checkout button | `getByRole('button', { name: 'Checkout' })` | Disabled when nothing orderable is ticked. Guests see `Log in to checkout` and go to login first |

### 3.6 Checkout (needs login)

URL: `/checkout`

| Element | Locator | What to test |
|---|---|---|
| Address options (radio) | `page.locator('input[name="addr"]')` | Default address is pre-selected; only one can be selected |
| "+ Add a new address" | `getByRole('button', { name: '+ Add a new address' })` | Shows the address form; "Save and use this address" saves it and selects it. With no saved address the form is open already |
| Preferred delivery date | `getByTestId('delivery-date')` (`<input type="date">`) | `min` = tomorrow, `max` = today + 30 days; optional; **Clear** button |
| Time slot (radio group) | `getByTestId('delivery-slot-afternoon')` | "No preference" is the default; exactly one slot at a time |
| Payment (radio) | `getByTestId('payment-cod')` | Cash on delivery is the only method and is checked |
| Order summary | `getByTestId('delivery-summary')` | Shows the chosen day and slot, items, delivery, total |
| Place order | `getByTestId('place-order')` | Disabled while no address is selected or the form is open. Success: toast `Order ORD-... placed. Pay cash on delivery.` and you land on **My orders** with a green notice. The cart keeps any unticked items |
| Errors | change stock in admin first | `Only N of "X" left` / `"X" is out of stock` appear as an error toast and nothing is ordered |

```ts
await page.getByTestId('delivery-date').fill(tomorrowPlus(3));        // 'YYYY-MM-DD'
await page.getByTestId('delivery-slot-afternoon').check();
await expect(page.getByTestId('delivery-summary')).toContainText('Afternoon');
await page.getByTestId('place-order').click();
await expect(page).toHaveURL(/\/orders$/);
```

### 3.7 My orders (needs login)

URL: `/orders`

| Element | Locator | What to test |
|---|---|---|
| Placed notice | `getByRole('status')` text `Order ORD-... placed!` | Only right after placing an order |
| Order card | `getByTestId('order-card')` | Order number, date, status badge, items, address, `Pay on delivery <total>`, delivery day/slot when chosen |
| Invoice link | `getByTestId('invoice-link')` | Opens the invoice in a **new tab** |
| Cancel order | `getByTestId('cancel-order')` | Shown until the order is **Packed**. Triggers a confirm dialog `Cancel order ORD-...? This cannot be undone.` Accept → toast `Order ORD-... cancelled`, status Cancelled, stock is returned. Dismiss → nothing changes |
| Empty state | text `You haven't ordered anything yet.` | New customer |

```ts
page.once('dialog', (d) => d.accept());                 // the confirm box
await card.getByTestId('cancel-order').click();
await expect(card).toContainText('Cancelled');

const [invoice] = await Promise.all([context.waitForEvent('page'), card.getByTestId('invoice-link').click()]);
await expect(invoice.getByTestId('invoice')).toContainText(orderNumber);
```

### 3.8 Invoice (needs login)

URL: `/orders/:id/invoice`

Customers see only their own invoices; another customer's order id shows `Order not found`.

| Element | Locator | What to test |
|---|---|---|
| Invoice | `getByTestId('invoice')` | Store name/logo and contact details, order number and date, bill/ship-to, payment, delivery day/slot |
| Items table | `getByRole('table')` | Columns Item / Qty / Unit price / Line total (`columnheader` roles); line totals add up |
| Totals | `getByTestId('invoice-total')` | Subtotal + delivery = total |
| Print button | `getByTestId('print-invoice')` | Calls `window.print()`: stub it with `page.evaluate(() => { window.print = () => (window.__p = true) })` |
| Print layout | `await page.emulateMedia({ media: 'print' })` | Header, footer and buttons are hidden. Chromium only: `await page.pdf()` produces a PDF |

### 3.9 Saved addresses (needs login)

URL: `/addresses`

| Element | Locator | What to test |
|---|---|---|
| "+ Add address" | `getByRole('button', { name: '+ Add address' })` | Opens the form |
| Form fields | `getByLabel('Full name *')`, `getByLabel('Phone *')`, `getByLabel('Postal code *')`, `getByLabel('Address line 1 *')`, `getByLabel('City *')`, `getByLabel('State *')`, `getByLabel('Label')`, `getByLabel('Country')` | Required-field validation (the `*` ones), server errors under the form |
| Default checkbox | `getByLabel('Make this my default address')` | Only one default at a time; the first address becomes default automatically |
| Edit / Make default / Delete | buttons inside the address card | Toasts `Address updated`, `Default address changed`, `Address deleted`. Delete asks `Delete this address?` (confirm dialog). The `Default` badge moves |

### 3.10 Contact page

URL: `/contact`

| Element | Locator | What to test |
|---|---|---|
| Page | `getByTestId('contact-page')` | Shows only what the admin filled in (Admin → Store settings → Contact & location) |
| Address / hours | `getByTestId('contact-address')`, `getByTestId('contact-hours')` | Text matches the settings |
| Phone / email | `getByTestId('contact-phone').getByRole('link')` | `href` starts with `tel:` / `mailto:` |
| Map | `getByTestId('contact-map')` (an `<iframe>`) | Test frame handling: `page.frameLocator('[data-testid=contact-map]')`. The map is external (OpenStreetMap), so for stable tests assert the iframe `src` and `title` and mock or skip the inside |
| Open in Google Maps | `getByTestId('contact-maps-link')` | `target="_blank"`, `rel="noopener noreferrer"`; opens a new tab |
| Empty state | `getByTestId('contact-empty')` | Shown when nothing is configured (admins also see a link to the settings) |

### 3.11 Admin area in general

URLs start with `/admin`. A logged-out visitor is sent to `/login`; a **customer** is sent to `/`. The left menu is
`Dashboard · Products · Categories · Banners · Orders · Store settings`
(`page.getByRole('link', { name: 'Banners' })`). Great for testing **role-based access**:

```ts
await loginAs(page, 'customer');
await page.goto('/admin/products');
await expect(page).toHaveURL('/');            // bounced
```

### 3.12 Admin: Products

URL: `/admin/products`

| Element | Locator | What to test |
|---|---|---|
| Search | `getByLabel('Search products')` | Filters the table (name, description or brand; about 300 ms after typing) |
| Table | `getByRole('table')` | Columns Name/Brand/Category/Price/Stock/Status; **15 per page** with pagination; Status shows `Visible` or `Hidden`; a higher MRP is shown struck through next to the price |
| Filter by category (dropdown) | `getByTestId('filter-category')` or `getByLabel('Filter by category')` → `selectOption({ label: 'Fashion' })` | Options: `All categories` + every category |
| Filter by brand (dropdown) | `getByTestId('filter-brand')` or `getByLabel('Filter by brand')` → `selectOption('Roadster')` | Options: `All brands` + every brand in the database; a brand typed in a new product appears here after saving |
| Filter by stock (dropdown) | `getByTestId('filter-stock')` or `getByLabel('Filter by stock')` → `selectOption('low')` | Values `in` (In stock), `low` (Low stock (1 to 5)), `out` (Out of stock); check the Stock column of every row |
| Filter by status (dropdown) | `getByTestId('filter-status')` or `getByLabel('Filter by status')` → `selectOption('hidden')` | Values `visible`, `hidden`; check the Status column. (Admin → Orders has a dropdown with the same label, on another page) |
| Sort products (dropdown) | `getByTestId('sort-products')` or `getByLabel('Sort products')` → `selectOption('stock_asc')` | Values `new`, `name`, `stock_asc`, `stock_desc`, `price_asc`, `price_desc` (empty value = Recommended); assert the row order |
| Clear filters | `getByTestId('clear-filters')` | Appears only when a filter or sort is set; resets all five dropdowns (not the search box) |
| Product count | `getByTestId('product-count')` | Text such as `8 products` / `1 product`; follows search and filters; goes back to page 1 on every change |
| No match | text `No products match these filters.` | Shown in the table when search/filters find nothing |
| "+ Add product" | `getByRole('button', { name: '+ Add product' })` | Opens a dialog (`getByRole('dialog', { name: 'Add product' })`) |
| Name, Price, Stock | `getByLabel('Name *')`, `getByLabel('Price *')`, `getByLabel('Stock *')` | Required; price/stock are number inputs (min 0; stock whole numbers) |
| Brand | `dialog.getByLabel('Brand')` (scope it to the dialog: the page also has "Filter by brand") | Optional, up to 60 characters; suggests existing brands; an existing spelling is reused (`roadster` is saved as `Roadster`) |
| MRP | `getByLabel('MRP')` | Optional price before discount. Lower than the price → `MRP cannot be lower than the price` |
| Discount preview | `getByTestId('discount-preview')` | Shows e.g. `30% off` while typing when MRP is higher than the price; empty otherwise |
| Colours (chip input) | `getByLabel('Add colour')`, then Enter, a comma, or `getByRole('button', { name: 'Add this colour' })` | Each colour becomes a chip (`getByTestId('colour-chip')`); repeats are skipped; `Blue, White` adds two; up to 10, then the box is disabled (`Colour limit reached`). Text still in the box is saved too |
| Remove a colour | `getByRole('button', { name: 'Remove colour Blue' })` | The chip disappears |
| Category (dropdown) | `getByLabel('Category *')` → `selectOption({ label: 'Fashion' })` (do **not** use `exact: true`: the label also wraps the "+ New category" button) | Required |
| "+ New category" | `getByRole('button', { name: '+ New category' })` then `getByLabel('New category name')` + `getByRole('button', { name: 'Add', exact: true })` (or press Enter) | Creates a category without leaving the form; toast `Category "X" added` |
| Visible checkbox | `getByLabel('Visible to shoppers')` | Unticked products disappear from the shop but stay in admin |
| Description | `getByLabel('Description')` | Up to 3000 characters |
| Upload image (file) | `getByLabel(/Upload image/)` → `setInputFiles('cat.png')` | JPG/PNG/WEBP/GIF up to 3 MB; others give a server error |
| Image URL | `getByLabel('…or image URL')` | Alternative to upload |
| Filter details | `+ Add detail` → `getByPlaceholder('Name (e.g. Size)')` / `'Value (e.g. XL)'`; remove with `getByRole('button', { name: 'Remove detail' })` | Free-form details (e.g. `Collar: Spread`) that become filter chips on the shop listing ([3.4](#34-search-and-category-results)) and show on the home-page card; existing names and values are suggested |
| Save | `dialog.getByRole('button', { name: 'Add product' })` / `'Save changes'` | Toasts `Product "X" added` / `updated`. **Scope "Add product" to the dialog or use `exact: true`:** the page behind also has the "+ Add product" button, so an unscoped `getByRole('button', { name: 'Add product' })` matches two elements |
| Edit / Delete | row buttons | Delete confirm: `Delete "X"? Past orders keep their copy of the item.` Toast `Deleted "X"` |
| **Export Excel** | `getByTestId('export-products')` | Download event, file `products.xlsx`; read it with ExcelJS and assert rows. Columns: Name, Description, Price, Stock, Category, Brand, MRP, Colours, Rating, Rating count, Attributes, Image URL, Active (only Name, Price and Category are required on import) |
| **Template** | `getByTestId('download-template')` | `products-template.xlsx` with header + 2 example rows + a help sheet |
| **Import Excel** | `getByTestId('import-products-input').setInputFiles('products.xlsx')` | Creates new products and updates existing ones with the same name. A result dialog `getByTestId('import-result')` lists skipped rows with the reason (e.g. `Price must be a number, 0 or more`) and categories that were created. A `.csv` or a file over 2 MB is refused with a toast |

```ts
const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-products').click()]);
expect(download.suggestedFilename()).toBe('products.xlsx');
await download.saveAs('tmp/products.xlsx');          // then read it with exceljs

await page.getByTestId('import-products-input').setInputFiles('data/new-products.xlsx');
await expect(page.getByTestId('import-result')).toContainText('2 added');

// add a product: everything inside the dialog is scoped to it
await page.getByRole('button', { name: '+ Add product' }).click();
const dialog = page.getByRole('dialog', { name: 'Add product' });
await dialog.getByLabel('Name *').fill(`Shirt ${Date.now()}`);
await dialog.getByLabel('Brand').fill('Roadster');
await dialog.getByLabel('Price *').fill('700');
await dialog.getByLabel('MRP').fill('1000');
await expect(dialog.getByTestId('discount-preview')).toHaveText('30% off');
await dialog.getByLabel('Add colour').fill('Blue');
await dialog.getByLabel('Add colour').press('Enter');
await expect(dialog.getByTestId('colour-chip')).toHaveCount(1);
await dialog.getByRole('button', { name: 'Add product' }).click();

// filter row
await page.getByTestId('filter-stock').selectOption('out');
await expect(page.getByTestId('product-count')).toHaveText(/\d+ products?/);
await page.getByTestId('clear-filters').click();
```

### 3.13 Admin: Categories

URL: `/admin/categories`

| Element | Locator | What to test |
|---|---|---|
| Add | `getByLabel('New category name')` + `getByRole('button', { name: 'Add' })` | Toast `Category "X" added`; duplicates are refused |
| Rename | `Rename` → `getByLabel('Category name')` → `Save` / `Cancel` | Toast `Category renamed to "X"` |
| Delete | `Delete` (confirm `Delete "X"?`) | A category that still has products gives `Move or delete the products in this category first` |
| Show in top menu | `getByRole('checkbox', { name: 'Show in top menu' })` per row | **Maximum 5.** Text `Top menu: 4 of 5 slots used`. At 5, the unticked boxes are **disabled**. Toasts `"X" added to the top menu` / `removed`. Check the effect in the shop header |

### 3.14 Admin: Banners

URL: `/admin/banners`

| Element | Locator | What to test |
|---|---|---|
| Banner rows | `getByTestId('banner-row')` | Title, image, status, position number |
| **Drag and drop reorder** | `rows.nth(0).dragTo(rows.nth(2))` | Rows can be dragged (handle `getByTestId('banner-handle')`). The order is saved (toast `Banner order saved`) and the shop slider follows it. Tip: the drop position depends on where you drop on the target row, so pass `targetPosition` |
| Up / down buttons | `getByTestId('banner-up')` / `getByTestId('banner-down')` | The keyboard-friendly alternative. First row's "up" and last row's "down" are disabled |
| "+ Add banner" | `getByRole('button', { name: '+ Add banner' })` | Form: Title, Subtitle, Link URL, Visible checkbox |
| **Drop zone** | `getByTestId('banner-dropzone')` | Click opens the file chooser (`page.waitForEvent('filechooser')`), or **drop a file** onto it. JPG/PNG/WEBP/GIF up to 3 MB, otherwise an error toast. `Remove selected file` clears it. The real input is `getByTestId('banner-file-input')` |
| Link URL validation | the Link URL field | `javascript:` and other schemes are refused (only `http(s)://` or `/...`) |
| Edit / Delete | row buttons | Toasts `Banner updated`, `Banner deleted`. Up to 20 banners |

```ts
const rows = page.getByTestId('banner-row');
await rows.nth(0).dragTo(rows.nth(2), { targetPosition: { x: 40, y: 50 } });   // drop on the lower half
await expect(page.getByRole('status')).toContainText('Banner order saved');

// dropping a file onto the zone (no real OS drag needed)
await page.getByTestId('banner-dropzone').dispatchEvent('drop', { dataTransfer });   // see Playwright docs: createDataTransfer
```

### 3.15 Admin: Orders

URL: `/admin/orders`

| Element | Locator | What to test |
|---|---|---|
| Search | `getByLabel('Search orders')` | By order number |
| Status filter (dropdown) | `getByLabel('Filter by status')` → `selectOption('placed')` | Filters the table |
| **From / To dates** | `getByTestId('orders-from')`, `getByTestId('orders-to')` | `fill('2026-12-24')`. The "To" day is included. From is limited to be on/before To. **Clear dates** (`getByTestId('orders-clear-dates')`) appears when a date is set |
| **Export Excel** | `getByTestId('export-orders')` | Downloads `orders-<date>.xlsx` containing exactly what the filters show (columns include Delivery date and Delivery slot) |
| Order row | `getByRole('button', { name: /ORD-/ })` | Click ▸ to expand items, address and subtotal |
| Delivery preference | `getByTestId('order-delivery')` | Pill `Deliver Mon 4 Jan, Afternoon` when the customer chose one |
| Update status (dropdown) | `getByLabel('Update status of ORD-...')` → `selectOption(...)` | Only **forward** moves are offered (Placed → Confirmed → Packed → Out for delivery → Delivered) plus Cancelled while allowed. Toast `Order ORD-... is now Packed`. Cancelling returns stock (`. Stock was returned.`). Delivered/Cancelled rows show `Final` |
| Pagination | `getByRole('navigation', { name: 'Pagination' })` | 15 per page |

### 3.16 Admin: Store settings and dashboard

URLs: `/admin/settings` and `/admin`

| Element | Locator | What to test |
|---|---|---|
| Store name, Tagline, Logo URL | `getByLabel('Store name')` etc. | Saved to the database; header, tab title and footer change. Empty store name is refused |
| Brand colour | `getByLabel('Brand colour')` (`<input type="color">`) | `fill('#eb2442')`: buttons and links change colour |
| Currency symbol, Delivery fee | `getByLabel('Currency symbol')`, `getByLabel('Delivery fee (0 = free)')` | Prices and cart/checkout totals change |
| Banner slide time | `getByLabel(/Banner slide time/)` | Between 2 and 30 seconds |
| Contact & location | `getByTestId('settings-phone')` / `-email` / `-address` / `-hours` / `-map-url` | Phone allows digits and `+ ( ) - .` only; email must be valid; the map address must start with **https://**; empty clears the field |
| Save | `getByRole('button', { name: 'Save settings' })` | Toast `Store settings saved`; errors appear as an error toast |
| Dashboard (`/admin`) | tiles `New orders`, `Total orders`, `Products`, `Customers`, `Cash collected (delivered)`; list `Low stock (5 or fewer)` | Numbers match the API (`GET /api/admin/stats`) |

---

## 4. Cross-cutting behaviours

| Topic | How it behaves | Playwright hint |
|---|---|---|
| **Toasts** | Top-right stack, max 4, identical messages are merged. Success/info = `role="status"`, errors = `role="alert"` | `page.getByRole('status')` / `page.getByRole('alert')` |
| **Confirm dialogs** (browser `window.confirm`) | Cancel order, delete product, delete category, delete address, delete banner | `page.once('dialog', d => d.accept())` or `d.dismiss()`; read `d.message()` |
| **New tabs** | Invoice link, banner links to other sites, "Open in Google Maps" | `context.waitForEvent('page')` |
| **Downloads** | Product export, template, orders export | `page.waitForEvent('download')`; read Excel with `exceljs` |
| **Uploads** | Product/banner images, Excel import | `locator.setInputFiles(...)`, `page.waitForEvent('filechooser')` |
| **Modal dialogs** | Add/Edit product, Import result: `role="dialog"` with an accessible name; close with the **✕** (`getByRole('button', { name: 'Close' })`) or by clicking outside | `getByRole('dialog', { name: 'Add product' })` |
| **Responsive** | Layout switches around 600 px; try 390 × 844 | `test.use({ ...devices['iPhone 13'] })` |
| **Accessibility** | Landmarks (header/nav/main/footer), labelled form controls, roles, `aria-current`, live regions | `@axe-core/playwright`: `new AxeBuilder({ page }).analyze()` |
| **Visual comparison** | Home, Contact, Invoice are stable pages (mask the banner and dates) | `await expect(page).toHaveScreenshot()` |
| **Keyboard** | Slider dots, menu, drop zone (Enter/Space), banner up/down buttons | `page.keyboard.press('Tab')` |
| **Session expiry** | A rejected token logs you out and shows the toast `Your session expired. Please log in again.` | Delete `shop_token` from localStorage and act |

---

## 5. API testing

Base URL `http://localhost:5000/api`. Protected calls need `Authorization: Bearer <token>`.
Errors always look like `{ "message": "..." }`.

| Area | Method and path | Who | Notes |
|---|---|---|---|
| Health | `GET /health` | public | `{ "ok": true }` |
| Auth | `POST /auth/register` `{name,email,password}` | public | 201 + token; 400 invalid; 409 duplicate email; **rate limited** |
| | `POST /auth/login` `{email,password}` | public | 200 + token; 401 wrong credentials |
| | `GET /auth/me` | login | 401 without token |
| Settings | `GET /settings` | public | Store name, colours, contact, delivery slots |
| | `PUT /settings` | admin | 400 on bad values; 403 for customers |
| Categories | `GET /categories`, `POST`, `PUT /:id`, `DELETE /:id` | read public, write admin | 409 when the 5-item menu is full or the category still has products |
| Products | `GET /products?search=&category=&page=&limit=` | public | `{items,total,page,pages}`; `limit` max 60; `search` looks in name, description and brand; `?all=1` includes hidden ones for admins |
| | `GET /products?brand=&color=&minPrice=&maxPrice=&discount=&attr.<Name>=&sort=` | public | List filters: `brand`, `color` and `attr.<Name>` can repeat (any of the values); `discount=30` means 30 % or more. `sort`: `recommended` (default), `new`, `price_asc`, `price_desc`, `discount`, `rating`, also `stock_asc`, `stock_desc`, `name`. 400 for a bad category, price or discount (0 to 100) |
| | `GET /products?all=1&stock=&status=` | admin | Only with `all=1` **and** an admin token: `stock=out\|low\|in` (low = 1 to 5), `status=visible\|hidden`; 400 on other values. Without an admin token both are ignored (a customer never sees hidden products) |
| | `GET /products/facets` (same filters as the list) | public | Filter options counted from the database: `{total, brands, colors, price:{min,max}, discounts, attributes}`; each group is counted without its own filter |
| | `GET /products/options` | admin | Every brand, colour and filter detail in use (suggestions for the product form): `{brands, colors, attributes}`; 401 without a token, 403 for customers |
| | `GET /products/home?perCategory=8` | public | Sections for the home page |
| | `GET /products/:id` | public | 404 for hidden products (admins can see them) |
| | `POST /products`, `PUT /:id`, `DELETE /:id` | admin | JSON or multipart (`imageFile` or `image` URL). Also `brand`, `mrp`, `colors` (a list, max 10); `discount` is worked out by the server; 400 when `mrp` is lower than `price` |
| | `GET /products/admin/export`, `GET /products/admin/template`, `POST /products/admin/import` | admin | Excel files; import is multipart field `file` |
| Cart | `GET /cart`, `PUT /cart` `{items:[{productId,qty}]}` | login | Replaces the whole cart |
| Addresses | `GET /addresses`, `POST`, `PUT /:id`, `DELETE /:id` | login | Required fields validated |
| Orders | `POST /orders` `{items,addressId,deliveryDate?,deliverySlot?}` | login | Server recalculates prices and stock. 409 `Only N of "X" left`; 400 for a bad date or slot |
| | `GET /orders/mine`, `GET /orders/:id`, `POST /orders/:id/cancel` | login | Cancel only until Packed (409 afterwards) |
| | `GET /orders/admin/all?status=&search=&from=&to=&page=` | admin | |
| | `GET /orders/admin/export?...` | admin | Excel |
| | `PATCH /orders/:id/status` `{status}` | admin | Forward only (409 otherwise) |
| Banners | `GET /banners` | public | Active only, in order |
| | `GET /banners/admin`, `POST`, `PUT /:id`, `DELETE /:id`, `PUT /banners/order` `{ids:[...]}` | admin | `order` needs **all** ids, otherwise 409 |
| Stats | `GET /admin/stats` | admin | Dashboard numbers |
| Images | `GET /uploads/<file>` | public | Uploaded pictures |

Typical status codes to assert: **400** validation · **401** no/invalid token · **403** customer calling an admin route ·
**404** unknown id · **409** conflict (stock, duplicates, menu full, stale list) · **429** too many login attempts.

```ts
import { test as base, request } from '@playwright/test';

// log in once through the API, reuse the token in the browser (saves your login rate limit)
export async function tokenFor(email: string, password: string) {
  const api = await request.newContext({ baseURL: 'http://localhost:5000' });
  const res = await api.post('/api/auth/login', { data: { email, password } });
  return (await res.json()).token as string;
}

test.beforeEach(async ({ page }) => {
  const token = await tokenFor('admin@shop.local', 'Admin@12345');
  await page.addInitScript((t) => localStorage.setItem('shop_token', t), token);   // the app reads "shop_token"
});

test('customers cannot read admin data', async ({ request }) => {
  const res = await request.get('http://localhost:5000/api/admin/stats', { headers: { Authorization: `Bearer ${customerToken}` } });
  expect(res.status()).toBe(403);
});
```

**Mocking and blocking** (the home page calls `/api/banners`, `/api/products/home`, `/api/categories`, `/api/settings`; the listing calls `/api/products?...` and `/api/products/facets?...`):

```ts
await page.route('**/api/products/home*', (route) => route.fulfill({ json: [] }));        // empty shop
await page.route('**/api/banners', (route) => route.fulfill({ status: 500, json: { message: 'boom' } }));
await page.route('**/uploads/**', (route) => route.abort());                               // broken images
```

---

## 6. Syllabus map (week by week)

| Week | Topic | Practise it on |
|---|---|---|
| 1 | Agile, Jira, JavaScript; writing test cases | Take any section of this guide as a "user story" and write test cases (e.g. *Checkout delivery date*) |
| 2 | TypeScript, async, first test | Home page: title, heading, add one product to the cart ([3.3](#33-home-page)) |
| 3 | Locators and actions | Header ([3.1](#31-header-and-footer-every-page)), Login ([3.2](#32-login-and-sign-up)), Address form ([3.9](#39-saved-addresses-needs-login)). Drag and drop: Banners ([3.14](#314-admin-banners)). Dropdowns: Admin orders. Radios: Checkout. Checkboxes: Cart |
| 4 | Assertions and tricky elements | Web tables: admin Products/Orders. Date pickers: Checkout, Admin orders. Alerts: cancel/delete. Frames: Contact map. Tabs: Invoice link. File upload/download: products, banners, exports. Read/write Excel: product import/export |
| 5 | End-to-end flows and debugging | Search → add to cart → checkout → place order → see it in My orders and in Admin → Orders. Use UI Mode, Inspector, Codegen and Trace Viewer on this flow |
| 6 | Framework design | Page objects for Login, Shop, Cart, Checkout, Orders, Admin pages; fixtures for a logged-in customer and admin; tags like `@smoke` and `@admin` |
| 7 | API testing and mocking | [Section 5](#5-api-testing): register, login, products CRUD, cart, order, cancel, 403/409 cases; storage state; mocking `/api/products/home`; screenshot comparison; mobile emulation |
| 8 | Scaling, stability, reports | Run the whole suite in parallel with unique data per worker; add retries; HTML and Allure reports |
| 9 | Git and CI/CD | Start the app in CI (`npm run build`, then `npm start` serves the site and API on :5000 against the MongoDB in `MONGO_URI`, taken from a CI secret) and run Playwright against it with GitHub Actions / Jenkins / Docker |
| 10 | AI testing, accessibility, career | axe-core on every page; Playwright MCP exploring the shop; interview questions around the flows above |

---

## 7. Not available (yet)

Things this shop does **not** contain, in case a lesson needs them: Shadow DOM, canvas, video, WebSockets,
CAPTCHA/OAuth/2-factor login, drag-to-reorder lists other than banners, an in-page iframe that is same-origin
(the Contact map is cross-origin), date-range pickers built from custom widgets (the dates are native pickers),
and online payment (cash on delivery only).

---

## 8. Keeping this guide correct

If you rename a label or move a button, update the matching row here. The same selectors are used by the browser tests
in the project, so the quickest check is to run the Playwright suite you build from this guide.
