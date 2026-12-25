# Class guide: one screen, ten weeks

The 10-week Playwright syllabus, shown on **one screen** of the practice shop: the **product listing screen**.
For every week: the syllabus point, where it is on the screen, the locator, and a short example.

## How to use this file in class

1. Start the app (next section) and open the product listing screen on the projector.
2. Jump to the week you are teaching. Each week is complete on its own.
3. Go down the table row by row. Point at the element, then show the locator.
4. Run the example. Then give the "Try it yourself" tasks.
5. "Not on this screen" tells you where else in the shop that point can be shown. Web tables, XPath and frames are on the [extra screen](#extra-profile) at the end of this file. Other pages are in [TESTING-GUIDE.md](TESTING-GUIDE.md).

## Start the app

Run **`start.bat`** in the `shop` folder. The app uses the shop's one shared remote database (`MONGO_URI` in `server/.env`). There is no separate practice database, and no reset by deleting a folder. Tests create real records in that shared database (orders, products, addresses). So use clearly named test data (for example names starting with "TEST"), clean up what you create, and do not delete or edit products you did not create. For a private copy, point `MONGO_URI` in `server/.env` at your own free MongoDB Atlas database and run `npm run seed -- --demo` in `server/` once. The website is http://localhost:5173 and the API is http://localhost:5000/api. To reach the screen, open http://localhost:5173/?all=1 (or home page → **All products →**), or click a category such as **Fashion** in the top menu, or type a word in the search box. The examples expect `baseURL: 'http://localhost:5173'` in `playwright.config.ts`. Save each example in the `tests` folder and run it with `npx playwright test`.

## Map of the screen

```text
+--------------------------------------------------------------------------------+
| HEADER   logo | All  Electronics  Fashion ... | [Search for products] | Account | Cart |
+--------------------------------------------------------------------------------+
| 1 Breadcrumb:  Home / All products                                             |
| 2 Title + count:  All products   139 items                                     |
+----------------------+---------------------------------------------------------+
| 3 FILTERS  CLEAR ALL | 4 Top chips: Collar v  Fabric v  Fit v  + 6 more         |
|   Brand   (search)   |                                    5 Sort by: [select]   |
|    [ ] Oakbury (16)  | 6 Applied chips:  Oakbury x   40% and above x            |
|    + 7 more          +---------------------------------------------------------+
|   Price   o------o   | 7 Grid of product cards (20 per page)                    |
|   Color              |    picture + rating, brand, name,                        |
|    [ ] Blue (23)     |    price  old price  (35% OFF),  - 1 +  [Add to cart]    |
|   Discount range     |                                                         |
|    ( ) 40% and above | 8 Pagination:  < Prev  1  2  3 ... 7  Next >             |
+----------------------+---------------------------------------------------------+
```

| # | Part | Test id or name |
|---|---|---|
| 1 | Breadcrumb | navigation named `Breadcrumb` |
| 2 | Title and count | `plp-title`, `plp-count` |
| 3 | Filters sidebar | `filters`, with `filter-brand`, `filter-price`, `filter-color`, `filter-discount`, `clear-all` |
| 4 | Top chips | `attr-chip-Fabric` opens `attr-menu-Fabric` |
| 5 | Sort | `sort-select` (label "Sort by") |
| 6 | Applied chips | `applied-filters`, each one is `applied-chip` |
| 7 | Grid | `product-card` |
| 8 | Pagination | navigation named `Pagination` |

Three facts about this screen:

- **Every filter you choose goes into the address bar**, for example `/?all=1&brand=Oakbury&color=Blue&discount=40&sort=price_asc&page=2`.
- **The filter lists come from the database.** A new product with a new brand makes a new checkbox. So the numbers on your screen can differ from the ones in this file.
- The whole screen has the test id `plp` (product listing page).

## Contents

- [Week 1: Foundations: Agile, Jira & JavaScript](#week-1)
- [Week 2: TypeScript, async & your first test](#week-2)
- [Week 3: Locators & actions](#week-3)
- [Week 4: Assertions & tricky elements](#week-4)
- [Week 5: End-to-end flows & debugging](#week-5)
- [Week 6: Framework design](#week-6)
- [Week 7: API testing & mocking](#week-7)
- [Week 8: Scaling, stability & reports](#week-8)
- [Week 9: Git & CI/CD](#week-9)
- [Week 10: AI testing, accessibility & career prep](#week-10)
- [Extra screen: profile page (tables, XPath, frames)](#extra-profile)

---

<a id="week-1"></a>
## Week 1: Foundations: Agile, Jira & JavaScript

Open: http://localhost:5173/?all=1 (app started with `start.bat`). No Playwright this week. We use the screen as the **thing we describe and model**. The locator column is for the trainer; locators are taught in Week 3.

| Syllabus point | Where on this screen | Element + locator | What to do / show |
|---|---|---|---|
| Node.js, VS Code, Git | Not an element | none | `start.bat` runs the shop with Node.js. Open the `shop` folder in VS Code and show the two running windows |
| Variables, data types, loops | One product card | `page.getByTestId('product-card')` | Name is a string, price is a number, "in stock" is a boolean. The grid is a loop over a list of products |
| Functions: normal, anonymous, arrow | Discount text on a card, like "(35% OFF)" | `page.getByTestId('card-discount')` | Write a function that works out the percent from old price and price |
| Callbacks and closures | Brand checkboxes | `page.getByTestId('filter-brand')` | A function that remembers one brand and returns a filter function |
| Array methods: map, filter, find | Brand filter and the grid | `page.getByTestId('filter-brand')` | `filter` is what the Brand filter does. `map` gives the list of names. `find` gets one product |
| Agile: epic, story, task, sprint | The whole screen | `page.getByTestId('plp')` | Epic: "Product listing". Story: "As a shopper I want to filter by brand, so that I see only that brand". Tasks: sidebar, chips, API |
| Jira demo | Not an element | none | Create the story above in Jira. Add the test cases below to it |

Example: plain JavaScript. Save as `week1.js` and run `node week1.js`.

```ts
// week1.js
const products = [
  { name: 'Brown Regular Fit Colourblocked Henley T-Shirt', brand: 'Oakbury', price: 330, mrp: 1099 },
  { name: 'Regular Fit Solid Cotton Formal Shirt', brand: 'Oakbury', price: 495, mrp: 1099 },
  { name: 'Cotton T-Shirt', brand: 'Zarvelo', price: 499, mrp: 999 },
];

// normal function: the "(70% OFF)" text on a card
function discountPercent(price, mrp) {
  return Math.round(((mrp - price) / mrp) * 100);
}

// closure: remembers the brand, returns a callback
function byBrand(brand) {
  return (product) => product.brand === brand;
}

const oakbury = products.filter(byBrand('Oakbury'));          // like ticking "Oakbury"
const names = oakbury.map((p) => p.name);                      // only the names
const cheap = products.find((p) => p.price < 400);             // first match

for (const p of products) {
  console.log(`${p.brand}: ${p.name} (${discountPercent(p.price, p.mrp)}% OFF)`);
}
console.log(names.length, 'Oakbury products. Cheapest found:', cheap.name);
```

Test cases for the story "filter by brand" (write these by hand, no code):

| # | Steps | Expected result |
|---|---|---|
| 1 | Tick **Oakbury** under Brand | Every card shows the brand Oakbury. The count next to the title equals the number beside Oakbury |
| 2 | Also tick **Zarvelo** | Cards of both brands are shown. The count goes up |
| 3 | Look above the grid | A chip "Oakbury" is shown. Its **x** removes the filter |
| 4 | Click **CLEAR ALL** | All ticks are gone. All products are back |
| 5 | Tick a brand, then reload the page | The brand is still ticked (it is in the address bar) |

Try it yourself

1. Add one more product to the array. Print only products with a discount of 50% or more.
2. Write a user story for **Sort by**. Write 4 test cases for it.
3. Write test cases for the **Discount range** radio buttons. Can you un-tick a radio button? How does the shopper remove it?

---

<a id="week-2"></a>
## Week 2: TypeScript, async & your first test

Open: http://localhost:5173/?all=1 (app started with `start.bat`). The examples need `baseURL: 'http://localhost:5173'` in `playwright.config.ts`. Locators are taught next week; this week we only use the test ids in the table.

| Syllabus point | Where on this screen | Element + locator | What to do / show |
|---|---|---|---|
| Objects, destructuring, JSON | The data behind the sidebar | `page.getByTestId('filters')` | Open http://localhost:5000/api/products/facets in the browser. That JSON fills the sidebar |
| Map and Set | Brand list | `page.getByTestId('filter-brand')` | A `Set` of brand names has no duplicates. A `Map` keeps brand → count |
| Classes and modules | Not an element | none | `import { test, expect } from '@playwright/test'` is a module import. Classes come back in Week 6 |
| TypeScript types and interfaces | One brand row, like "Oakbury (16)" | `page.getByTestId('filter-brand')` | Describe one row as `interface FacetOption { value: string; count: number }` |
| Promises | The grid loads after the page opens | `page.getByTestId('product-card')` | `fetch(...)` and every Playwright call return a Promise |
| async / await, try / catch | Same | `page.getByTestId('plp-count')` | `await` waits for the Promise. `try / catch` handles "the app is not running" |
| Playwright install, first test | Title and count | `page.getByTestId('plp-title')` | `npm init playwright@latest`, then run example 2 |
| Browser, context and page | Cart number in the header | `page.getByRole('link', { name: /Cart/ })` | Two contexts are two separate shoppers. Each has its own cart |

Example 1: types, Promise, async/await, try/catch, Set and Map.

```ts
// tests/week2-data.spec.ts
import { test, expect } from '@playwright/test';

interface FacetOption { value: string; count: number }
interface Facets { total: number; brands: FacetOption[]; colors: FacetOption[] }

test('read the filter data with async and await', async () => {
  try {
    const response = await fetch('http://localhost:5000/api/products/facets');
    const facets: Facets = await response.json();
    const { total, brands } = facets;                          // destructuring

    const names = new Set(brands.map((b) => b.value));         // Set: unique names
    const counts = new Map<string, number>();                  // Map: brand -> count
    for (const b of brands) counts.set(b.value, b.count);

    console.log(`${total} products, ${names.size} brands`);
    expect(names.size).toBe(brands.length);
    expect(counts.get(brands[0].value)).toBe(brands[0].count);
  } catch (error) {
    throw new Error('Could not read the API. Is the app running? ' + error);
  }
});
```

Example 2: your first test.

```ts
// tests/week2-first.spec.ts
import { test, expect } from '@playwright/test';

test('the listing screen opens', async ({ page }) => {
  await page.goto('/?all=1');
  await expect(page).toHaveURL(/all=1/);
  await expect(page.getByTestId('plp-title')).toHaveText('All products');
  await expect(page.getByTestId('plp-count')).toHaveText(/\d+ items/);
});
```

Example 3: browser, context and page.

```ts
// tests/week2-context.spec.ts
import { test, expect } from '@playwright/test';

test('two contexts are two separate shoppers', async ({ browser }) => {
  const contextA = await browser.newContext();
  const contextB = await browser.newContext();
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();

  await pageA.goto('http://localhost:5173/?all=1');
  await pageB.goto('http://localhost:5173/?all=1');
  await pageA.getByRole('button', { name: 'Add to cart' }).first().click();

  await expect(pageA.getByRole('link', { name: 'Cart, 1 items' })).toBeVisible();
  await expect(pageB.getByRole('link', { name: 'Cart, 0 items' })).toBeVisible();

  await contextA.close();
  await contextB.close();
});
```

Try it yourself

1. In example 1, print each colour with its count (use `facets.colors`).
2. In example 2, open `/?q=shirt` and check the title is `Results for "shirt"`.
3. Remove one `await` in example 2. Run it. What happens?

Not on this screen: nothing. Every point of this week can be shown here.

---

<a id="week-3"></a>
## Week 3: Locators & actions

Open: http://localhost:5173/?all=1 (app started with `start.bat`). The examples need `baseURL: 'http://localhost:5173'` in `playwright.config.ts`.

| Syllabus point | Where on this screen | Element + locator | What to do / show |
|---|---|---|---|
| Locators: getByRole | Brand checkbox | `page.getByRole('checkbox', { name: /^Oakbury/ })` | The name on screen is "Oakbury (16)". The number changes, so match the start only |
| Locators: getByRole | Pagination | `page.getByRole('button', { name: 'Page 2' })` | Also `page.getByRole('button', { name: 'Next ›' })` |
| Locators: getByLabel | Sort dropdown | `page.getByLabel('Sort by')` | The label text finds the `<select>` |
| Locators: getByText | Discount on a card | `page.getByText('% OFF)').first()` | Text that the shopper reads |
| Locators: getByPlaceholder | Search box in the header | `page.getByPlaceholder('Search for products')` | Grey hint text inside the box |
| Locators: getByTestId | Count beside the title | `page.getByTestId('plp-count')` | Shows "139 items" |
| CSS and XPath fallback | Product names | `page.locator('[data-testid="product-card"] h3')` | XPath for the same: `page.locator('xpath=//article[@data-testid="product-card"]//h3')`. Use only when the `getBy...` locators cannot do it |
| Strict mode | Add to cart buttons | `page.getByRole('button', { name: 'Add to cart' })` | Many buttons match. `.click()` fails with a "strict mode violation". Fix: `.first()` or look inside one card |
| Click, type, read text | Search box, count | `page.getByTestId('plp-title')` | `.click()`, `.fill('shirt')`, `.innerText()` |
| Hover | Account button in the header | `page.getByRole('button', { name: 'Account' })` | `.hover()` opens a menu with `page.getByRole('menuitem', { name: 'Log in / Sign up' })` |
| Keyboard | Top chip menu | `page.getByTestId('attr-chip-Fabric')` | Click opens `page.getByTestId('attr-menu-Fabric')`. `page.keyboard.press('Escape')` closes it |
| Dropdowns | Sort | `page.getByTestId('sort-select')` | `.selectOption('price_asc')` or `.selectOption({ label: 'Price: low to high' })` |
| Radio buttons | Discount range | `page.getByTestId('filter-discount').getByLabel('40% and above')` | `.check()`. Only one can be chosen |
| Checkboxes | Brand, Color | `page.getByTestId('filter-color').getByRole('checkbox', { name: /^Blue/ })` | `.check()` and `.uncheck()` |
| Auto-waiting | The grid reloads after every filter | `page.getByTestId('product-card')` | No sleep is needed. Playwright waits until the element is ready before it clicks |

Example 1: the five main locators.

```ts
// tests/week3-locators.spec.ts
import { test, expect } from '@playwright/test';

test('five ways to find an element', async ({ page }) => {
  await page.goto('/?all=1');

  await expect(page.getByRole('heading', { name: 'All products' })).toBeVisible();   // role
  await expect(page.getByLabel('Sort by')).toBeVisible();                            // label
  await expect(page.getByText('% OFF)').first()).toBeVisible();                      // text
  await expect(page.getByPlaceholder('Search for products')).toBeVisible();          // placeholder
  await expect(page.getByTestId('plp-count')).toBeVisible();                         // test id

  // fallback: CSS and XPath find the same product names
  const byCss = await page.locator('[data-testid="product-card"] h3').count();
  const byXpath = await page.locator('xpath=//article[@data-testid="product-card"]//h3').count();
  expect(byCss).toBe(byXpath);
});
```

Example 2: actions.

```ts
// tests/week3-actions.spec.ts
import { test, expect } from '@playwright/test';

test('checkbox, radio, dropdown, type, keyboard, hover', async ({ page }) => {
  await page.goto('/?all=1');

  await page.getByRole('checkbox', { name: /^Oakbury/ }).check();                        // checkbox
  await expect(page).toHaveURL(/brand=Oakbury/);

  await page.getByTestId('filter-discount').getByLabel('40% and above').check();         // radio
  await expect(page).toHaveURL(/discount=40/);

  await page.getByLabel('Sort by').selectOption({ label: 'Price: low to high' });        // dropdown
  await expect(page).toHaveURL(/sort=price_asc/);

  await page.getByTestId('attr-chip-Fabric').click();                                    // click
  await expect(page.getByTestId('attr-menu-Fabric')).toBeVisible();
  await page.keyboard.press('Escape');                                                   // keyboard
  await expect(page.getByTestId('attr-menu-Fabric')).toBeHidden();

  await page.getByRole('button', { name: 'Account' }).hover();                           // hover
  await expect(page.getByRole('menuitem', { name: 'Log in / Sign up' })).toBeVisible();

  await page.getByPlaceholder('Search for products').fill('shirt');                      // type
  await expect(page).toHaveURL(/q=shirt/);
  console.log(await page.getByTestId('plp-title').innerText());                          // read text
});
```

Example 3: strict mode. One locator must match one element.

```ts
// tests/week3-strict.spec.ts
import { test, expect } from '@playwright/test';

test('strict mode: be exact', async ({ page }) => {
  await page.goto('/?all=1');
  await page.getByRole('checkbox', { name: /^Oakbury/ }).check();
  await expect(page).toHaveURL(/brand=Oakbury/);

  // Now 'Oakbury' is the label of the checkbox AND part of the chip button "Remove filter Oakbury".
  // page.getByLabel('Oakbury').click() would fail: strict mode violation, 2 elements.
  await expect(page.getByLabel('Oakbury')).toHaveCount(2);

  // Fix 1: look only inside the Brand group
  await expect(page.getByTestId('filter-brand').getByLabel('Oakbury')).toBeChecked();
  // Fix 2: ask for the role you want
  await page.getByRole('button', { name: 'Remove filter Oakbury' }).click();
  await expect(page.getByRole('checkbox', { name: /^Oakbury/ })).not.toBeChecked();
});
```

Good to know: the address bar changes a moment after the click. Use `await expect(page).toHaveURL(...)`. Do not read `page.url()` straight after a click.

Try it yourself

1. Tick the colour **Blue**. Check that the address bar has `color=Blue`.
2. Click the **Search brands** button (`page.getByRole('button', { name: 'Search brands' })`). Type `zar` in the box (`page.getByPlaceholder('Search brand')`). How many brand checkboxes are left?
3. Go to page 2 with the **Page 2** button. Then find the same button with a CSS locator.

Not on this screen: **Drag and drop**. Show it on Admin → Banners, see [TESTING-GUIDE.md section 3.14](TESTING-GUIDE.md#314-admin-banners). **More XPath** (rows and columns of a table, going sideways and up): see [Extra screen: profile page](#extra-profile) at the end of this file. The assignment (login and registration) is on the login page, see [section 3.2](TESTING-GUIDE.md#32-login-and-sign-up).

---

<a id="week-4"></a>
## Week 4: Assertions & tricky elements

Open: http://localhost:5173/?all=1 (app started with `start.bat`). The examples need `baseURL: 'http://localhost:5173'` in `playwright.config.ts`.

| Syllabus point | Where on this screen | Element + locator | What to do / show |
|---|---|---|---|
| Web-first assertions | Title | `page.getByTestId('plp-title')` | `toHaveText('All products')`. It retries until the text is there |
| Web-first assertions | Address bar | none (the page itself) | `await expect(page).toHaveURL(/brand=Oakbury/)` |
| Web-first assertions | Brand checkbox | `page.getByRole('checkbox', { name: /^Oakbury/ })` | `toBeChecked()` and `not.toBeChecked()` |
| Web-first assertions | Sort dropdown | `page.getByTestId('sort-select')` | `toHaveValue('price_asc')` |
| Web-first assertions | Grid | `page.getByTestId('product-card')` | `toHaveCount(20)`: a full page has 20 cards |
| Web-first assertions | Pagination | `page.getByRole('button', { name: '‹ Prev' })` | `toBeDisabled()` on page 1 |
| Web-first assertions | Top chip | `page.getByTestId('attr-chip-Fabric')` | `toHaveAttribute('aria-expanded', 'true')` after a click |
| Soft assertions | Parts of one card | `page.getByTestId('card-price')` | `expect.soft(...)`: the test goes on and reports every failed check at the end |
| expect.poll | Count beside the title | `page.getByTestId('plp-count')` | Read the number again and again until it is smaller than before |
| toPass | Count and the brand row | `page.getByTestId('filter-brand').locator('label', { hasText: 'Oakbury' })` | Retry a whole block: the number in "Oakbury (16)" equals the count |

Example 1: web-first assertions.

```ts
// tests/week4-assertions.spec.ts
import { test, expect } from '@playwright/test';

test('web-first assertions on the listing', async ({ page }) => {
  await page.goto('/?all=1');
  await expect(page.getByTestId('plp-title')).toHaveText('All products');
  await expect(page.getByTestId('product-card')).toHaveCount(20);
  await expect(page.getByRole('button', { name: '‹ Prev' })).toBeDisabled();

  const oakbury = page.getByRole('checkbox', { name: /^Oakbury/ });
  await expect(oakbury).not.toBeChecked();
  await oakbury.check();
  await expect(oakbury).toBeChecked();
  await expect(page).toHaveURL(/brand=Oakbury/);
  await expect(page.getByTestId('applied-chip')).toHaveText('Oakbury');

  await page.getByTestId('sort-select').selectOption('price_asc');
  await expect(page.getByTestId('sort-select')).toHaveValue('price_asc');

  const chip = page.getByTestId('attr-chip-Fabric');
  await expect(chip).toHaveAttribute('aria-expanded', 'false');
  await chip.click();
  await expect(chip).toHaveAttribute('aria-expanded', 'true');
});
```

Example 2: soft assertions, expect.poll and toPass.

```ts
// tests/week4-retry.spec.ts
import { test, expect } from '@playwright/test';

test('soft assertions on one card', async ({ page }) => {
  await page.goto('/?all=1&discount=40');
  const card = page.getByTestId('product-card').first();
  await expect.soft(card.getByRole('heading')).toHaveText(/\S/);          // has a name
  await expect.soft(card.getByTestId('card-price')).toHaveText(/\d/);     // has a price
  await expect.soft(card.getByTestId('card-mrp')).toBeVisible();          // old price
  await expect.soft(card.getByTestId('card-discount')).toHaveText(/\d+% OFF/);
});

test('expect.poll and toPass', async ({ page }) => {
  await page.goto('/?all=1');
  const count = page.getByTestId('plp-count');
  await expect(count).toHaveText(/\d+ items/);
  const before = parseInt(await count.innerText());

  await page.getByRole('checkbox', { name: /^Oakbury/ }).check();

  // expect.poll: ask again and again until the number is smaller
  await expect.poll(async () => parseInt(await count.innerText())).toBeLessThan(before);

  // toPass: retry the whole block until every line passes
  await expect(async () => {
    const row = await page.getByTestId('filter-brand').locator('label', { hasText: 'Oakbury' }).innerText();
    const inBrackets = row.match(/\((\d+)\)/)![1];                       // "Oakbury (16)" -> "16"
    expect(await count.innerText()).toBe(`${inBrackets} items`);
  }).toPass();
});
```

Good to know: do not write numbers like 16 or 139 in a test. They come from the database. Read them from the page, as above.

Try it yourself

1. Tick the radio **40% and above**. Check that every `card-discount` on the page shows 40 or more.
2. Open `/?all=1&brand=Oakbury&attr.Diet=Vegan`. Assert the text `No products found` and the button `Clear all filters`.
3. Go to the last page. Assert that **Next ›** is disabled.

Not on this screen:

- **Web tables**: the order history table on the profile page, see [Extra screen: profile page](#extra-profile) at the end of this file.
- **Date pickers**: Checkout delivery date, see [section 3.6](TESTING-GUIDE.md#36-checkout-needs-login).
- **Alerts**: Cancel order, see [section 3.7](TESTING-GUIDE.md#37-my-orders-needs-login). **Tabs**: the Invoice link in the same section.
- **Frames** (and a frame inside a frame): the order tracker on the profile page, see [Extra screen: profile page](#extra-profile) at the end of this file.
- **File upload / download** and **Read and write Excel**: Admin → Products, see [section 3.12](TESTING-GUIDE.md#312-admin-products).

---

<a id="week-5"></a>
## Week 5: End-to-end flows & debugging

Open: http://localhost:5173/?all=1 (app started with `start.bat`). The examples need `baseURL: 'http://localhost:5173'` in `playwright.config.ts`.

| Syllabus point | Where on this screen | Element + locator | What to do / show |
|---|---|---|---|
| E2E flow: search, cart, checkout | Search box | `page.getByPlaceholder('Search for products')` | Type "shirt". The title becomes `Results for "shirt"` |
| E2E flow: search, cart, checkout | Card buttons | `page.getByRole('button', { name: 'Increase quantity' }).first()` | Plus, then **Add to cart** |
| E2E flow: search, cart, checkout | Message after adding | `page.getByRole('status')` | Shows "Added 2 × (name) to cart". It disappears after about 3.5 seconds, so assert it at once |
| E2E flow: search, cart, checkout | Cart in the header | `page.getByRole('link', { name: /^Cart, \d+ items$/ })` | The number goes up |
| Capture order ID | No order on this screen. Same skill: capture the product name | `page.getByTestId('product-card').first().getByRole('heading')` | Save the text in a variable. Use it later in the test |
| Chain and filter locators | One card out of many | `page.getByTestId('product-card').filter({ hasText: 'Shirt' })` | Also `.filter({ has: page.getByTestId('card-discount') })`, `.first()`, `.nth(1)` |
| Wait for network responses | The grid reloads after a filter | `page.getByRole('checkbox', { name: /^Oakbury/ })` | `page.waitForResponse(...)` for `/api/products?` |
| Timeouts | The message after adding | `page.getByRole('status')` | `toBeVisible({ timeout: 2000 })`, `test.setTimeout(60000)` |
| UI Mode and VS Code extension | Whole test | none | `npx playwright test --ui`. Hover the steps and watch the screen |
| Inspector and Codegen | Whole screen | none | `npx playwright codegen "http://localhost:5173/?all=1"`. Click a brand and see the locator it writes. `npx playwright test --debug` opens the Inspector |
| Trace Viewer, HTML report | Whole test | none | `npx playwright test --trace on`, then `npx playwright show-report` |

Example 1: a flow on this screen. Search, sort, add to cart.

```ts
// tests/week5-flow.spec.ts
import { test, expect } from '@playwright/test';

test('search, sort and add to cart', async ({ page }) => {
  await page.goto('/?all=1');

  await page.getByPlaceholder('Search for products').fill('shirt');
  await expect(page.getByTestId('plp-title')).toHaveText('Results for "shirt"');

  await page.getByLabel('Sort by').selectOption('price_asc');
  await expect(page).toHaveURL(/sort=price_asc/);

  // chain and filter: the first card that has an "Add to cart" button
  const card = page.getByTestId('product-card')
    .filter({ has: page.getByRole('button', { name: 'Add to cart' }) })
    .first();
  const name = await card.getByRole('heading').innerText();              // capture a value

  await card.getByRole('button', { name: 'Increase quantity' }).click();
  await card.getByRole('button', { name: 'Add to cart' }).click();

  await expect(page.getByRole('status')).toContainText(`Added 2 × ${name} to cart`, { timeout: 2000 });
  await expect(page.getByRole('link', { name: 'Cart, 2 items' })).toBeVisible();
});
```

Example 2: wait for the network response.

```ts
// tests/week5-network.spec.ts
import { test, expect } from '@playwright/test';

test('wait for the product list response', async ({ page }) => {
  await page.goto('/?all=1');

  // start waiting BEFORE the click
  const responsePromise = page.waitForResponse(
    (r) => r.url().includes('/api/products?') && r.url().includes('brand=Oakbury') && r.status() === 200,
  );
  await page.getByRole('checkbox', { name: /^Oakbury/ }).check();
  const response = await responsePromise;

  const body = await response.json();                                    // { items, total, page, pages }
  await expect(page.getByTestId('plp-count')).toHaveText(`${body.total} items`);
  await expect(page.getByTestId('card-brand').first()).toHaveText('Oakbury');
});
```

Try it yourself

1. Run example 1 with `npx playwright test --ui`. Find the step where the message appears.
2. Change example 1: pick the first card that has the text `Shirt` and a discount (`card-discount`).
3. Record a test with Codegen: open the screen, tick **Blue**, sort by **Better discount**. Compare its locators with the Week 3 table.

Not on this screen: the **checkout** part of the flow and **Capture order ID**. They need a login. See [TESTING-GUIDE.md section 3.6](TESTING-GUIDE.md#36-checkout-needs-login) and [section 3.7](TESTING-GUIDE.md#37-my-orders-needs-login). The assignment (a booking flow) is not in this app; the closest flow here is search → cart → checkout → My orders.

---

<a id="week-6"></a>
## Week 6: Framework design

Open: http://localhost:5173/?all=1 (app started with `start.bat`). This week has three files. Keep the folder names: `pages`, `data`, `tests`.

| Syllabus point | Where on this screen | Element + locator | What to do / show |
|---|---|---|---|
| Page Object Model | The whole screen becomes one class | `page.getByTestId('plp')` | `ListingPage` below: locators as fields, actions as methods |
| Folder structure, utilities | Prices on cards, like "₹1,299.00" | `page.getByTestId('card-price')` | `pages/`, `data/`, `tests/`. The `prices()` method turns the text into numbers |
| Test data in JSON | Sort options | `page.getByTestId('sort-select')` | `data/sorts.json` holds the six options |
| Parameterized tests | Sort options | `page.getByLabel('Sort by')` | One test per row of the JSON file |
| Custom fixtures | Not an element | none | `listing` fixture: every test gets the screen already open |
| Hooks and tags | Not an element | none | `test.beforeEach(...)`. Tag: `{ tag: '@smoke' }`, run with `npx playwright test --grep @smoke` |
| describe, test.step, skip / only / fixme / slow | Filters button for phones | `page.getByTestId('filters-toggle')` | It only shows below 900 px wide, so that test uses `test.skip(...)` on wide screens |
| Environments: baseURL, .env, dev / QA | The address of the shop | none | `baseURL: process.env.BASE_URL ?? 'http://localhost:5173'` in the config. Tests only say `page.goto('/?all=1')` |
| ESLint: catch a missing await | Any assertion | none | `expect(page).toHaveURL(/sort=/)` without `await` passes even when wrong. The rule `@typescript-eslint/no-floating-promises` catches it |

File 1: the page object.

```ts
// pages/ListingPage.ts
import { expect, type Locator, type Page } from '@playwright/test';

export class ListingPage {
  readonly page: Page;
  readonly title: Locator;
  readonly count: Locator;
  readonly cards: Locator;
  readonly sort: Locator;
  readonly chips: Locator;

  constructor(page: Page) {
    this.page = page;
    this.title = page.getByTestId('plp-title');
    this.count = page.getByTestId('plp-count');
    this.cards = page.getByTestId('product-card');
    this.sort = page.getByLabel('Sort by');
    this.chips = page.getByTestId('applied-chip');
  }

  async open() {
    await this.page.goto('/?all=1');
    await expect(this.cards.first()).toBeVisible();
  }

  async tickBrand(name: string) {
    await this.page.getByTestId('filter-brand').getByLabel(name).check();
    await expect(this.page).toHaveURL(new RegExp('brand=' + encodeURIComponent(name)));
  }

  async sortBy(value: string) {
    await this.sort.selectOption(value);
  }

  async clearAll() {
    await this.page.getByTestId('clear-all').click();
    await expect(this.chips).toHaveCount(0);
  }

  // utility: "₹1,299.00" -> 1299
  async prices(): Promise<number[]> {
    const texts = await this.page.getByTestId('card-price').allInnerTexts();
    return texts.map((t) => Number(t.replace(/[^\d.]/g, '')));
  }
}
```

File 2: test data, saved as `data/sorts.json`.

```json
[
  { "value": "new", "label": "What's new" },
  { "value": "price_asc", "label": "Price: low to high" },
  { "value": "price_desc", "label": "Price: high to low" },
  { "value": "discount", "label": "Better discount" },
  { "value": "rating", "label": "Customer rating" }
]
```

File 3: the tests.

```ts
// tests/week6-listing.spec.ts
import { test as base, expect } from '@playwright/test';
import { ListingPage } from '../pages/ListingPage';
import sorts from '../data/sorts.json';

// custom fixture: a ListingPage that is already open
const test = base.extend<{ listing: ListingPage }>({
  listing: async ({ page }, use) => {
    const listing = new ListingPage(page);
    await listing.open();
    await use(listing);
  },
});

test.describe('Listing screen', () => {
  test.beforeEach(async ({ listing }) => {
    await expect(listing.title).toHaveText('All products');
  });

  test('brand filter adds a chip', { tag: '@smoke' }, async ({ listing }) => {
    await test.step('tick a brand', async () => {
      await listing.tickBrand('Oakbury');
    });
    await test.step('check the chip, then clear', async () => {
      await expect(listing.chips).toHaveText('Oakbury');
      await listing.clearAll();
    });
  });

  // parameterized: one test for every row in sorts.json
  for (const { value, label } of sorts) {
    test(`sort by "${label}" puts sort=${value} in the address bar`, async ({ listing, page }) => {
      await listing.sort.selectOption({ label });
      await expect(page).toHaveURL(new RegExp(`sort=${value}`));
    });
  }

  test('price low to high is in order', async ({ listing, page }) => {
    await listing.sortBy('price_asc');
    await expect(page).toHaveURL(/sort=price_asc/);
    await expect(async () => {
      const prices = await listing.prices();
      expect(prices).toEqual([...prices].sort((a, b) => a - b));
    }).toPass();
  });

  test('Filters button on a phone', async ({ page }) => {
    const width = page.viewportSize()?.width ?? 1280;
    test.skip(width >= 900, 'The Filters button only shows below 900 px');
    await expect(page.getByTestId('filters-toggle')).toBeVisible();
  });
});
```

Also show: `test.only(...)` runs one test, `test.fixme(...)` marks a broken test, `test.slow()` gives a test three times the time.

Try it yourself

1. Add a method `tickColor(name)` to `ListingPage`. The colour checkboxes are inside `page.getByTestId('filter-color')`.
2. Add a JSON file with three brands. Write one parameterized test that ticks each brand and checks the chip.
3. Remove the `await` before one `expect`. Does the test still pass? Turn on the ESLint rule and look again.

Not on this screen: nothing. This week is about how the test code is organised. The assignment asks for page objects of your capstone; for other pages of this shop see [TESTING-GUIDE.md](TESTING-GUIDE.md).

---

<a id="week-7"></a>
## Week 7: API testing & mocking

Open: http://localhost:5173/?all=1 (app started with `start.bat`). The examples need `baseURL: 'http://localhost:5173'` in `playwright.config.ts`. The API is at http://localhost:5000/api.

The screen makes two calls. Show them in the browser's Network tab:

- `GET /api/products?brand=Oakbury&sort=price_asc&page=1&limit=20` gives the cards: `{ items, total, page, pages }`.
- `GET /api/products/facets?brand=Oakbury` gives the sidebar: `{ total, brands, colors, price, discounts, attributes }`.

| Syllabus point | Where on this screen | Element + locator | What to do / show |
|---|---|---|---|
| API tests: GET | The data behind the grid | `page.getByTestId('product-card')` | `request.get('http://localhost:5000/api/products', { params: { brand: 'Oakbury' } })` |
| API + UI hybrid test | Brand rows, like "Oakbury (16)" | `page.getByTestId('filter-brand').getByRole('checkbox')` | Read the brands from the API. Check that the screen shows the same names and numbers |
| Storage state | Cart in the header | `page.getByRole('link', { name: /Cart/ })` | A guest cart is kept in the browser. `context.storageState({ path: 'cart.json' })` saves it. A new context with `storageState: 'cart.json'` has the same cart |
| Mock and block requests | Sidebar | `page.getByTestId('filter-brand')` | `page.route('**/api/products/facets*', ...)` with your own brand list |
| Mock and block requests | Empty grid | `page.getByText('No products found')` | Answer `/api/products?` with an empty list |
| Mock and block requests | Card pictures | `page.getByTestId('product-card').locator('img')` | `page.route('**/uploads/**', (route) => route.abort())` blocks the pictures |
| Screenshot comparison | Sidebar | `page.getByTestId('filters')` | `await expect(page.getByTestId('filters')).toHaveScreenshot()`. The first run saves the picture. Mock the facets first, so the picture stays the same |
| Mobile emulation | Filters button | `page.getByTestId('filters-toggle')` | Below 900 px wide the sidebar is hidden. This button opens it |

Example 1: API test, and API + UI together.

```ts
// tests/week7-api.spec.ts
import { test, expect } from '@playwright/test';

const API = 'http://localhost:5000/api';

test('GET products: filter and sort', async ({ request }) => {
  const response = await request.get(`${API}/products`, {
    params: { brand: 'Oakbury', sort: 'price_asc', limit: 5 },
  });
  expect(response.status()).toBe(200);

  const body = await response.json();
  expect(body.items.length).toBeGreaterThan(0);
  for (const item of body.items) expect(item.brand).toBe('Oakbury');

  const prices = body.items.map((item: { price: number }) => item.price);
  expect(prices).toEqual([...prices].sort((a, b) => a - b));
});

test('GET with a wrong value gives 400', async ({ request }) => {
  const response = await request.get(`${API}/products`, { params: { minPrice: 'abc' } });
  expect(response.status()).toBe(400);
  expect((await response.json()).message).toContain('Minimum price');
});

test('API + UI: the sidebar shows what the API says', async ({ page, request }) => {
  const response = await request.get(`${API}/products/facets`);
  const facets = await response.json();

  await page.goto('/?all=1');
  await expect(page.getByTestId('plp-count')).toHaveText(`${facets.total} items`);
  for (const brand of facets.brands.slice(0, 3)) {
    await expect(page.getByRole('checkbox', { name: `${brand.value} (${brand.count})` })).toBeVisible();
  }
});
```

Example 2: mock and block.

```ts
// tests/week7-mock.spec.ts
import { test, expect } from '@playwright/test';

test('mock the sidebar data', async ({ page }) => {
  await page.route('**/api/products/facets*', (route) =>
    route.fulfill({
      json: {
        total: 1,
        brands: [{ value: 'Class Demo Brand', count: 1 }],
        colors: [{ value: 'Blue', count: 1 }],
        price: { min: 100, max: 500 },
        discounts: [{ value: 10, count: 1 }],
        attributes: [],
      },
    }),
  );
  await page.goto('/?all=1');
  await expect(page.getByTestId('filter-brand').getByRole('checkbox')).toHaveCount(1);
  await expect(page.getByRole('checkbox', { name: 'Class Demo Brand (1)' })).toBeVisible();
});

test('mock an empty list and block the pictures', async ({ page }) => {
  await page.route('**/uploads/**', (route) => route.abort());
  await page.route('**/api/products?*', (route) =>
    route.fulfill({ json: { items: [], total: 0, page: 1, pages: 1 } }),
  );
  await page.goto('/?all=1');
  await expect(page.getByText('No products found')).toBeVisible();
  await expect(page.getByTestId('plp-count')).toHaveText('0 items');
});
```

Example 3: storage state and mobile emulation.

```ts
// tests/week7-state-mobile.spec.ts
import { test, expect } from '@playwright/test';

test('storage state keeps the guest cart', async ({ page, context, browser }) => {
  await page.goto('/?all=1');
  await page.getByRole('button', { name: 'Add to cart' }).first().click();
  await expect(page.getByRole('link', { name: 'Cart, 1 items' })).toBeVisible();
  await context.storageState({ path: 'cart.json' });                     // save

  const newContext = await browser.newContext({ storageState: 'cart.json' });   // load
  const newPage = await newContext.newPage();
  await newPage.goto('http://localhost:5173/?all=1');
  await expect(newPage.getByRole('link', { name: 'Cart, 1 items' })).toBeVisible();
  await newContext.close();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the Filters button opens the sidebar', async ({ page }) => {
    await page.goto('/?all=1');
    const toggle = page.getByTestId('filters-toggle');
    await expect(page.getByTestId('filter-brand')).toBeHidden();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByTestId('filter-brand')).toBeVisible();
  });
});
```

Try it yourself

1. Call `GET /api/products?discount=40&limit=60`. Check that every item has `discount` of 40 or more.
2. Mock `/api/products?` with status 500. Which text does the screen show?
3. Mock the facets with two brands. Take a screenshot of the sidebar with `toHaveScreenshot()`. Run it twice.

Not on this screen:

- **POST, PUT, DELETE** and **Auth tokens**: they need the admin login. They change real records in the shared database: use "TEST" names and delete what you create. See [TESTING-GUIDE.md section 5](TESTING-GUIDE.md#5-api-testing).
- **Setup project** (log in once, reuse the login): the listing needs no login. Use the login flow in [section 5](TESTING-GUIDE.md#5-api-testing).

---

<a id="week-8"></a>
## Week 8: Scaling, stability & reports

Open: http://localhost:5173/?all=1 (app started with `start.bat`). This week is mostly about the config file and the command line. The screen gives us the tests to run.

| Syllabus point | Where on this screen | Element + locator | What to do / show |
|---|---|---|---|
| Config: browsers, retries, workers | Not an element | none | The config below runs the listing tests on 3 browsers |
| Parallel and serial runs | Filters | `page.getByTestId('filters')` | Each test opens its own address, like `/?all=1&brand=Oakbury`. Tests do not share anything, so they can run at the same time |
| Parallel and serial runs | Cart in the header | `page.getByRole('link', { name: /Cart/ })` | Each test has its own browser context, so its own guest cart. `test.describe.configure({ mode: 'serial' })` only when tests must run in order |
| Flaky tests: retries, trace on first retry | Address bar after a click | `page.getByRole('checkbox', { name: /^Oakbury/ })` | Flaky: `expect(page.url()).toContain('brand=')` straight after the click. Stable: `await expect(page).toHaveURL(/brand=/)` |
| Flaky tests: retries, trace on first retry | Message after adding | `page.getByRole('status')` | It is gone after about 3.5 seconds. Assert it right after the click |
| Screenshot and video settings | Whole screen | none | `screenshot: 'only-on-failure'`, `video: 'retain-on-failure'` in the config |
| Run by tag, npm scripts | Not an element | none | `npx playwright test --grep @smoke`. In `package.json`: `"test:smoke": "playwright test --grep @smoke"` |
| HTML and Allure reports | Not an element | none | `npx playwright show-report`. Allure: `npm i -D allure-playwright`, then add `['allure-playwright']` to `reporter` |

File 1: the config.

```ts
// playwright.config.ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,                 // tests in one file also run at the same time
  retries: 1,                          // run a failed test one more time
  workers: 3,                          // 3 tests at the same time
  reporter: [['html']],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',           // record a trace when a test is retried
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
```

File 2: tests that are safe to run in parallel.

```ts
// tests/week8-parallel.spec.ts
import { test, expect } from '@playwright/test';

test.describe('filters, each test on its own', () => {
  test('brand from the address bar', { tag: '@smoke' }, async ({ page }) => {
    await page.goto('/?all=1&brand=Oakbury');
    await expect(page.getByRole('checkbox', { name: /^Oakbury/ })).toBeChecked();
    await expect(page.getByTestId('applied-chip')).toHaveText('Oakbury');
  });

  test('discount from the address bar', async ({ page }) => {
    await page.goto('/?all=1&discount=40');
    await expect(page.getByTestId('filter-discount').getByLabel('40% and above')).toBeChecked();
  });

  test('stable check of the address bar', { tag: '@smoke' }, async ({ page }) => {
    await page.goto('/?all=1');
    await page.getByRole('checkbox', { name: /^Oakbury/ }).check();
    // flaky:  expect(page.url()).toContain('brand=Oakbury');   <- the address bar may not have changed yet
    await expect(page).toHaveURL(/brand=Oakbury/);              // stable: it waits
  });
});

test.describe('steps that depend on each other', () => {
  test.describe.configure({ mode: 'serial' });                  // one after the other, in this order

  test('page 1 has no way back', async ({ page }) => {
    await page.goto('/?all=1');
    await expect(page.getByRole('button', { name: '‹ Prev' })).toBeDisabled();
  });

  test('page 2 has a way back', async ({ page }) => {
    await page.goto('/?all=1&page=2');
    await expect(page.getByRole('button', { name: '‹ Prev' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
  });
});
```

Commands to show:

```text
npx playwright test                       all tests, 3 browsers, in parallel
npx playwright test --workers=1           one at a time
npx playwright test --project=firefox     one browser
npx playwright test --grep @smoke         only the tagged tests
npx playwright test --retries=2           retry failed tests twice
npx playwright show-report                open the HTML report
```

Try it yourself

1. Run the tests with `--workers=1` and then with `--workers=3`. Compare the time in the report.
2. Make one test fail on purpose. Open the report. Find the screenshot, the video and the trace.
3. Change the "stable check" test to the flaky line. Run it 10 times with `--repeat-each=10`. Does it always pass?

Not on this screen: nothing can be "shown on an element" for config, reports and npm scripts. They are tools. The listing tests above are what you run with them.

---

<a id="week-9"></a>
## Week 9: Git & CI/CD

This week is about tools, not about elements. The listing screen is what the pipeline tests. Nothing new is clicked on the screen.

| Syllabus point | Where on this screen | Element + locator | What to do / show |
|---|---|---|---|
| Git and GitHub: branches, pull requests | Not an element | none | Make a branch `listing-smoke`. Add the test below. Open a pull request |
| GitHub Actions: pipeline, secrets, sharding | Not an element | none | The workflow below starts the shop, then runs the test. Sharding: `npx playwright test --shard=1/2` |
| Run on every push and on a schedule | Not an element | none | `on: push` and `on: schedule` in the workflow |
| Publish reports and traces from CI | Not an element | none | The `upload-artifact` step keeps the `playwright-report` folder |
| Jenkins and Docker overview | Not an element | none | Same steps in a Jenkins job: start the shop, run `npx playwright test`, keep the report |

The test the pipeline runs. It is small and it does not depend on numbers in the database.

```ts
// tests/week9-smoke.spec.ts
import { test, expect } from '@playwright/test';

test('listing smoke test', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/?all=1');
  await expect(page.getByTestId('plp-title')).toHaveText('All products');
  await expect(page.getByTestId('product-card').first()).toBeVisible();
  await expect(page.getByTestId('filter-brand').getByRole('checkbox').first()).toBeVisible();

  await page.getByTestId('sort-select').selectOption('price_asc');
  await expect(page).toHaveURL(/sort=price_asc/);
});
```

A starting point for the workflow file `.github/workflows/playwright.yml`. It has not been run for this guide: adjust the folder names to your own repository.

```yaml
name: Playwright tests
on:
  push:
  schedule:
    - cron: '30 2 * * *'        # every day at 02:30 UTC
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Start the shop (database from repository secrets)
        working-directory: shop
        env:
          MONGO_URI: ${{ secrets.MONGO_URI }}
          JWT_SECRET: ${{ secrets.JWT_SECRET }}
        run: |
          npm run install:all
          npm run dev:server &
          npm run dev:client &
          npx wait-on http://localhost:5173 http://localhost:5000/api/health
      - name: Run the tests
        run: |
          npm ci
          npx playwright install --with-deps chromium
          npx playwright test --grep @smoke
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: playwright-report
          path: playwright-report
```

Secrets: the shop needs two to start, `MONGO_URI` and `JWT_SECRET`. Add them under Settings → Secrets and variables → Actions. The smoke test itself needs none, because the listing needs no login. A test that logs in must read the password from a secret, like `${{ secrets.ADMIN_PASSWORD }}`. Never write a password in the workflow file.

Try it yourself

1. Push the smoke test on a branch. Open a pull request. Watch the run on the Actions tab.
2. Break the test on purpose (expect the title `Everything`). Download the report from the failed run.
3. Add `--shard=1/2` and `--shard=2/2` as two jobs. When does this help?

Not on this screen: every point of this week. Git, GitHub Actions, Jenkins and Docker are tools around the tests. They are not part of the shop app.

---

<a id="week-10"></a>
## Week 10: AI testing, accessibility & career prep

Open: http://localhost:5173/?all=1 (app started with `start.bat`). The example needs `baseURL: 'http://localhost:5173'` in `playwright.config.ts` and `npm i -D @axe-core/playwright`.

| Syllabus point | Where on this screen | Element + locator | What to do / show |
|---|---|---|---|
| Playwright MCP and AI agents | Whole screen | `page.getByTestId('plp')` | Give the agent the prompt below. Compare the locators it picks with the Week 3 table |
| Accessibility checks with axe-core | Filters sidebar | `page.getByTestId('filters')` | The sidebar has the name "Filters". Every checkbox, radio and slider has a label. Run axe on it. Today axe finds one real problem: the grey numbers like "(16)" are too pale (rule `color-contrast`) |
| Accessibility checks with axe-core | Price slider | `page.getByLabel('Minimum price')` | A slider with a name. Also `page.getByLabel('Maximum price')` |
| Accessibility checks with axe-core | Landmarks | `page.getByRole('navigation', { name: 'Breadcrumb' })` | Also `page.getByRole('navigation', { name: 'Pagination' })` and `page.getByRole('navigation', { name: 'Categories' })` |
| Finish and polish capstone | Not an element | none | Use the Week 6 page object as the model for your own pages |
| Bonus: code review of your project | Not an element | none | Review the Week 6 files: names, no sleeps, no hard-coded numbers |
| Bonus: interview questions (JavaScript, Playwright) | This screen gives good questions | `page.getByLabel('Oakbury')` | "Why can this locator fail after the brand is ticked?" (strict mode, Week 3). "Why `toHaveURL` and not `page.url()`?" (Week 8) |
| Bonus: resume, GitHub review, mock interview | Not an element | none | Not about the app |

A prompt for an AI agent with Playwright MCP:

```text
Open http://localhost:5173/?all=1. Tick the brand "Oakbury". Sort by "Price: low to high".
Tell me the name and price of the first product. Then write a Playwright test in TypeScript
for these steps. Use getByRole, getByLabel or getByTestId. Do not use CSS or XPath.
```

Then check the agent's work: does the test run? Did it write a product count as a fixed number? Did it wait for the address bar with `toHaveURL`?

Example: an accessibility check with axe-core.

```ts
// tests/week10-a11y.spec.ts
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('the filters sidebar: accessibility check', async ({ page }) => {
  await page.goto('/?all=1');
  await expect(page.getByTestId('filter-brand')).toBeVisible();

  const results = await new AxeBuilder({ page })
    .include('[data-testid="filters"]')          // check only the sidebar
    .disableRules(['color-contrast'])            // known problem: the grey numbers like "(16)"
    .analyze();

  for (const v of results.violations) console.log(v.id, '-', v.help);
  expect(results.violations).toEqual([]);
});

test('landmarks and labels by role', async ({ page }) => {
  await page.goto('/?all=1');
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Pagination' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Filters' })).toBeVisible();
  await expect(page.getByLabel('Minimum price')).toBeVisible();
  await expect(page.getByLabel('Maximum price')).toBeVisible();
});
```

Try it yourself

1. Remove the `.disableRules(...)` line. The test fails. Read what axe prints. Which elements is it about? Who should fix it: the tester or the developer?
2. Use the keyboard only: Tab to the **Fabric** chip, press Enter, press Escape. Where is the focus now? Write a test for it.
3. Ask the AI agent to test the **Discount range** radios. Review its test like a pull request.

Not on this screen: **Finish and polish capstone**, **code review**, **resume, GitHub review, mock interview**. These are about your own project, not about the app.

---

<a id="extra-profile"></a>
## Extra screen: profile page (tables, XPath, frames)

The listing screen has no table and no frame. The **profile page** has both. Use it in Week 3 (XPath) and Week 4 (web tables, frames).

### How to get there

1. Sign up with your own test account on http://localhost:5173/login (tab **Sign up**). Do not use the admin account.
2. Place at least one order: add a product to the cart, go to checkout, add an address, click **Place order**. Without an order the table is empty.
3. Move the mouse over **Profile** in the header and click **My profile**. The address is http://localhost:5173/profile.

For the trainer: to show different statuses, move one order forward in Admin → Orders, and cancel another one.

### Map of the page

```text
+--------------------------------------------------------------------------------+
| My profile                                                                     |
+---------------------------------------+----------------------------------------+
| 1 Your details                        | 2 Password                             |
|   Name  [            ]                |   Current password      [          ]   |
|   Email [            ]                |   New password          [          ]   |
|   [Save details]                      |   Confirm new password  [          ]   |
|                                       |   [Change password]                    |
+---------------------------------------+----------------------------------------+
| 3 Order history            Status [All statuses v]                             |
|   ORDER NO.   DATE   ITEMS   TOTAL   STATUS   ACTIONS                          |
|   ORD-...     ...    3       ...     Packed   [Track] [Invoice] [Cancel]       |
|   ORD-...     ...    1       ...     Placed   [Track] [Invoice] [Cancel]       |
|   Total (2 orders)           ...                                               |
+--------------------------------------------------------------------------------+
| 4 Track your order                                                             |
|  +-- frame #track-frame -----------------------------------------------------+ |
|  | Order number [ORD-...      ] [Track]                                       | |
|  | Order ORD-...   Packed · 3 items · ...                                     | |
|  | Step  Stage  Date  State        (5 rows: Placed ... Delivered)             | |
|  |  +-- frame #partner-frame ---------------------------------------------+  | |
|  |  | 5 Shop Express   Tracking ID: SE-........   [Copy tracking ID]       |  | |
|  |  |   #  Event  Date and time                                            |  | |
|  |  +-----------------------------------------------------------------------+  | |
|  +---------------------------------------------------------------------------+ |
+--------------------------------------------------------------------------------+
```

| # | Part | Id or test id |
|---|---|---|
| 1 | Details form | `profile-form`, with `profile-name`, `profile-email` |
| 2 | Password form | `password-form`, with `current-password`, `new-password`, `confirm-password` |
| 3 | Order history table | `order-history`, status dropdown `history-status` |
| 4 | Tracking frame | `track-frame`. Inside it: `track-order`, `track-submit`, `track-result`, `track-steps` |
| 5 | Partner frame (inside frame 4) | `partner-frame`. Inside it: `partner-tracking-id`, `copy-tracking`, `copy-status`, `partner-events` |

Four facts about this page:

- **Order numbers are random.** In this file `ORD-…` stands for a real order number. Copy one from your own table. The examples read it from the page.
- **The header looks like capitals, but it is not.** On screen you see "ORDER NO.". The real text is "Order no.". The capitals come from the style of the page. XPath sees the real text. Playwright's `innerText()` gives the capitals.
- **Dates follow the language of your browser**, for example "Dec 25, 2026" or "25 Dec 2026". Do not write a date in a test.
- Parts 4 and 5 can be switched off by the admin (Store settings → **Show order tracking widget**). Then the **Track** buttons are gone too.

All the examples below start with the same login. Save this helper once. Put in your own test account.

```ts
// tests/profile-helper.ts
import { expect, type Page } from '@playwright/test';

const EMAIL = 'your-test-account@example.com';   // your OWN test account, never the admin
const PASSWORD = 'your-password';

// Logs in, opens My profile and returns the order number of the first row.
export async function openProfile(page: Page): Promise<string> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(EMAIL);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();

  await page.getByRole('button', { name: 'Profile', exact: true }).hover();
  await page.getByRole('menuitem', { name: 'My profile' }).click();
  await expect(page.getByRole('heading', { name: 'My profile' })).toBeVisible();

  const firstRow = page.locator('#order-history tbody tr[data-order]').first();
  await expect(firstRow).toBeVisible();                 // fails here? Place an order first
  return (await firstRow.getAttribute('data-order'))!;
}
```

Good to know: the login is limited to 50 tries in 15 minutes. If you see "Too many attempts", wait a few minutes.

### Part A: XPath on the order history table

A table is rows inside rows: `table` → `thead`, `tbody`, `tfoot` → `tr` → `th` or `td`. In each body row the order number is a `th`, the other cells are `td`. In Playwright, put `xpath=` in front: `page.locator('xpath=…')`.

| What to find | XPath | Playwright |
|---|---|---|
| All body rows | `//table[@id="order-history"]/tbody/tr` | `page.locator('xpath=//table[@id="order-history"]/tbody/tr')` |
| Header cells | `//table[@id="order-history"]/thead//th` | `page.locator('xpath=//table[@id="order-history"]/thead//th')` |
| Status of one order | `//table[@id="order-history"]//tr[th[normalize-space()="ORD-…"]]/td[@class="col-status"]` | `page.locator('xpath=//table[@id="order-history"]//tr[th[normalize-space()="ORD-…"]]/td[@class="col-status"]')` |
| Items count of one order (go sideways) | `//th[normalize-space()="ORD-…"]/following-sibling::td[2]` | `page.locator('xpath=//th[normalize-space()="ORD-…"]/following-sibling::td[2]')` |
| A row by its attribute | `//tr[@data-order="ORD-…"]` | `page.locator('xpath=//tr[@data-order="ORD-…"]')` |
| All cancelled rows | `//tr[@data-status="cancelled"]` | `page.locator('xpath=//tr[@data-status="cancelled"]')` |
| Cancel button of the row whose status is Placed | `//tr[td[@class="col-status"][normalize-space()="Placed"]]//button[@data-action="cancel"]` | `page.locator('xpath=//tr[td[@class="col-status"][normalize-space()="Placed"]]//button[@data-action="cancel"]')` |
| First row | `(//table[@id="order-history"]/tbody/tr)[1]` | `page.locator('xpath=(//table[@id="order-history"]/tbody/tr)[1]')` |
| Last row | `(//table[@id="order-history"]/tbody/tr)[last()]` | `page.locator('xpath=(//table[@id="order-history"]/tbody/tr)[last()]')` |
| Footer text, like "Total (2 orders)" | `//table[@id="order-history"]/tfoot/tr/th` | `page.locator('xpath=//table[@id="order-history"]/tfoot/tr/th')` |
| From a button up to its row | `//button[@data-action="track"]/ancestor::tr` | `page.locator('xpath=//button[@data-action="track"]/ancestor::tr')` |
| The sorted column | `//th[@aria-sort]` | `page.locator('xpath=//th[@aria-sort]')`. The attribute value is `ascending` or `descending` |

How to read them:

- `//` means "anywhere below". `/` means "directly inside".
- `[@id="order-history"]` is a condition on an attribute. `[1]` and `[last()]` are positions.
- `tr[th[...]]` means "a row that **has** such a `th` inside". The condition is in the brackets; the result is still the row.
- `normalize-space()` is the text without spaces at the start and the end.
- `following-sibling::td[2]` goes **sideways**: the second `td` after this cell. `ancestor::tr` goes **up**: the row around this button.

When is XPath the better tool? When you must walk **up** or **sideways**: "from this order number to the status in the same row", "from this button to its row". CSS can only go down. When you go down only, CSS or a role locator is shorter. The same status cell without XPath:

```ts
page.locator('#order-history tr[data-order="ORD-…"] td.col-status');          // CSS
page.getByRole('row', { name: /ORD-…/ }).locator('td.col-status');            // role, then CSS
```

Example A: XPath on the table.

```ts
// tests/profile-xpath.spec.ts
import { test, expect } from '@playwright/test';
import { openProfile } from './profile-helper';

test('XPath on the order history table', async ({ page }) => {
  const orderNo = await openProfile(page);
  const table = '//table[@id="order-history"]';

  // rows and header
  const rows = page.locator(`xpath=${table}/tbody/tr`);
  const count = await rows.count();
  expect(count).toBeGreaterThan(0);
  await expect(page.locator(`xpath=${table}/thead//th`)).toHaveCount(6);

  // first row, and a row by its attribute
  await expect(page.locator(`xpath=(${table}/tbody/tr)[1]/th`)).toHaveText(orderNo);
  await expect(page.locator(`xpath=//tr[@data-order="${orderNo}"]`)).toHaveCount(1);

  // from the order number to other cells of the same row
  const status = page.locator(`xpath=${table}//tr[th[normalize-space()="${orderNo}"]]/td[@class="col-status"]`);
  await expect(status).toHaveText(/^(Placed|Confirmed|Packed|Out for delivery|Delivered|Cancelled)$/);
  const items = page.locator(`xpath=//th[normalize-space()="${orderNo}"]/following-sibling::td[2]`);
  await expect(items).toHaveText(/^\d+$/);

  // footer: the count is read from the page, not written in the test
  const word = count === 1 ? 'order' : 'orders';
  await expect(page.locator(`xpath=${table}/tfoot/tr/th`)).toHaveText(`Total (${count} ${word})`);

  // the sorted column: at the start it is Date, newest first
  await expect(page.locator('xpath=//th[@aria-sort]')).toHaveAttribute('aria-sort', 'descending');

  // from a button up to its row (every row has a Track button while tracking is switched on)
  await expect(page.locator('xpath=//button[@data-action="track"]/ancestor::tr')).toHaveCount(count);

  // the same status cell with CSS
  const byCss = page.locator(`#order-history tr[data-order="${orderNo}"] td.col-status`);
  expect(await byCss.innerText()).toBe(await status.innerText());
});
```

### Part B: frames

A frame (`<iframe>`) is a page inside the page. It has its own document. `page.locator(...)` only looks in the main document, so it finds nothing inside a frame. First go into the frame with `page.frameLocator(...)`, then look for the element there.

| What to find | XPath (inside the frame) | Playwright |
|---|---|---|
| The frame itself | (on the page) `//iframe[@id="track-frame"]` | `const frame = page.frameLocator('#track-frame')` |
| Order number box | `//input[@id="track-order"]` | `frame.getByLabel('Order number')` |
| Track button | `//button[@id="track-submit"]` | `frame.getByRole('button', { name: 'Track' })` |
| All steps (always 5 rows) | `//table[@id="track-steps"]/tbody/tr` | `frame.locator('xpath=//table[@id="track-steps"]/tbody/tr')` |
| The current stage | `//tr[@aria-current="step"]/th` | `frame.locator('xpath=//tr[@aria-current="step"]/th')` |
| State of the step Delivered | `//tr[@data-step="delivered"]/td[last()]` | `frame.locator('xpath=//tr[@data-step="delivered"]/td[last()]')`. The text is `Done`, `Current` or `Pending` |

Example B: type in the frame, read the steps table.

```ts
// tests/profile-frame.spec.ts
import { test, expect } from '@playwright/test';
import { openProfile } from './profile-helper';

test('track an order inside the frame', async ({ page }) => {
  const orderNo = await openProfile(page);

  // the page cannot see inside the frame
  await expect(page.locator('#track-order')).toHaveCount(0);

  const frame = page.frameLocator('#track-frame');
  await frame.getByLabel('Order number').fill(orderNo);
  await frame.getByRole('button', { name: 'Track' }).click();

  await expect(frame.locator('#track-result')).toHaveAttribute('data-order', orderNo);
  await expect(frame.locator('xpath=//table[@id="track-steps"]/tbody/tr')).toHaveCount(5);
  await expect(frame.locator('xpath=//tr[@data-step="placed"]/th')).toHaveText('Placed');
  await expect(frame.locator('xpath=//tr[@data-step="delivered"]/td[last()]')).toHaveText(/^(Done|Current|Pending)$/);

  // a running order has one current stage; a cancelled order has none
  const current = frame.locator('xpath=//tr[@aria-current="step"]/th');
  if (await current.count() === 1) console.log('Current stage:', await current.innerText());
});
```

### Part C: a frame inside a frame

The delivery partner panel is a second frame **inside** the first one. Go in step by step: page → first frame → second frame.

| What to find | XPath (inside the nested frame) | Playwright |
|---|---|---|
| The nested frame | (inside the first frame) `//iframe[@id="partner-frame"]` | `const partner = frame.frameLocator('#partner-frame')` |
| Tracking ID | `//strong[@id="partner-tracking-id"]` | `partner.locator('#partner-tracking-id')`. It matches `/^SE-[0-9A-Z]{8}$/` |
| First event (always "Order received") | `//table[@id="partner-events"]/tbody/tr[1]/td[2]` | `partner.locator('xpath=//table[@id="partner-events"]/tbody/tr[1]/td[2]')` |
| Copy button | `//button[@id="copy-tracking"]` | `partner.getByRole('button', { name: 'Copy tracking ID' })` |
| "Copied" message | `//span[@id="copy-status"]` | `partner.locator('#copy-status')` |

Example C: the nested frame.

```ts
// tests/profile-nested-frame.spec.ts
import { test, expect } from '@playwright/test';
import { openProfile } from './profile-helper';

test('read the delivery partner panel in the nested frame', async ({ page }) => {
  const orderNo = await openProfile(page);

  const frame = page.frameLocator('#track-frame');
  await frame.getByLabel('Order number').fill(orderNo);
  await frame.getByRole('button', { name: 'Track' }).click();
  await expect(frame.locator('#track-result')).toHaveAttribute('data-order', orderNo);

  const partner = frame.frameLocator('#partner-frame');
  await expect(partner.locator('#partner-name')).toHaveText('Shop Express');
  await expect(partner.locator('#partner-tracking-id')).toHaveText(/^SE-[0-9A-Z]{8}$/);
  await expect(partner.locator('xpath=//table[@id="partner-events"]/tbody/tr[1]/td[2]')).toHaveText('Order received');

  await partner.getByRole('button', { name: 'Copy tracking ID' }).click();
  await expect(partner.locator('#copy-status')).toHaveText('Copied');     // gone again after about 2 seconds
});
```

### Profile forms: negative tests

> **Warning: this is the shop's one shared database.** Use your own test account. Never change the email or the password of the admin account. If you change your own password in a test, change it back, or the next login fails.

| # | Steps | Expected result |
|---|---|---|
| 1 | In **Email** type `not-an-email`, click **Save details** | Red message under the form: `Enter a valid email` |
| 2 | In **Email** type the email of another account, click **Save details** | `An account with this email already exists` |
| 3 | Type two different values in **New password** and **Confirm new password**, click **Change password** | `Passwords do not match` |
| 4 | Type a wrong **Current password** (new and confirm are the same), click **Change password** | `Current password is incorrect`. You are still logged in |
| 5 | Change the **Name**, click **Save details** | Green message `Profile updated`. The name in the Profile menu changes |
| 6 | Type the right current password and a new one twice, click **Change password** | Green message `Password changed`. The three boxes are empty |

Locators: `page.locator('#profile-email')`, `page.locator('#new-password')`, `page.getByRole('button', { name: 'Save details' })`. The red message is `page.getByRole('alert')`. The green message is `page.getByRole('status')`; it disappears after about 3.5 seconds. Careful with labels: `page.getByLabel('New password')` matches two boxes, because "Confirm new password" has the same words. Use `page.getByLabel('New password', { exact: true })`.

Try it yourself

1. Write an XPath for the **Total** cell of your first order. Start from the order number and go sideways.
2. Choose **Cancelled** in the Status dropdown (`page.getByTestId('history-status')`). Check with XPath that every body row has `data-status="cancelled"`, or that the table says `No orders with this status.`
3. Click the **Total** header button twice. Which value does `//th[@aria-sort]` have after each click?
4. Click **Track** in a row of the table. Do not type anything. Check inside the frame that `#track-result` has that order number.
5. Inside the frame, track `ORD-DOESNOTEXIST`. Which message do you see? Find it with `frame.locator('#track-error')`.
6. Write test 3 from the negative tests table. Why does it not need a real password?

More about this page (all elements, the API calls behind it): [TESTING-GUIDE.md section 3.17](TESTING-GUIDE.md#317-profile-page-needs-login) and [section 3.18](TESTING-GUIDE.md#318-order-tracking-iframe-and-nested-iframe-needs-login).
