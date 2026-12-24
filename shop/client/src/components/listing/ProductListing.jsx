import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Pagination } from '../Common.jsx';
import ProductCard from './ProductCard.jsx';
import FiltersSidebar from './FiltersSidebar.jsx';
import AttributeChips from './AttributeChips.jsx';
import { discountText, priceRangeText, wholeMoney } from './format.js';
import '../../pages/listing.css';

const PAGE_SIZE = 20; // 5 per row x 4 rows (also divides evenly into 4 and 2 columns)
const ATTR = 'attr.';
const SORTS = [
  ['recommended', 'Recommended'],
  ['new', "What's new"],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['discount', 'Better discount'],
  ['rating', 'Customer rating'],
];

const numOrNull = (s) => (s !== null && s !== '' && Number.isFinite(Number(s)) ? Number(s) : null);

// Everything the address bar selects, e.g.
// /?category=<id>&brand=Roadster&brand=HIGHLANDER&color=Blue&minPrice=300&maxPrice=1500&discount=40&attr.Collar=Spread&sort=price_asc&page=2
function readFilters(params) {
  const attrs = {};
  for (const [k, v] of params) {
    if (k.startsWith(ATTR) && k.length > ATTR.length && v !== '') (attrs[k.slice(ATTR.length)] ||= []).push(v);
  }
  return {
    brands: params.getAll('brand').filter(Boolean),
    colors: params.getAll('color').filter(Boolean),
    minPrice: numOrNull(params.get('minPrice')),
    maxPrice: numOrNull(params.get('maxPrice')),
    discount: params.get('discount') || '',
    attrs,
  };
}

// The same filters as an API query string (`q` is sent as `search`; `all=1` is a page flag and is NOT sent,
// because for the API it means "include inactive products").
function apiFilterQuery(params) {
  const out = new URLSearchParams();
  const q = params.get('q');
  const category = params.get('category');
  if (q) out.set('search', q);
  if (category) out.set('category', category);
  for (const [k, v] of params) {
    if (v === '') continue;
    if (k === 'brand' || k === 'color' || k.startsWith(ATTR)) out.append(k, v);
  }
  for (const k of ['minPrice', 'maxPrice', 'discount']) {
    const v = params.get(k);
    if (v) out.set(k, v);
  }
  return out;
}

// A search result, one category, or all products: filters on the left, attribute chips and sorting on top,
// a paged grid of cards. All state lives in the address bar; every filter option comes from the facets API.
export default function ProductListing() {
  const toast = useToast();
  const { money } = useSettings();
  const [urlParams, setParams] = useSearchParams();
  // The router applies address-bar changes a moment later (as a transition). `draft` holds the change just made
  // so a ticked checkbox / moved slider shows at once; it is dropped as soon as the address bar catches up.
  const [draft, setDraft] = useState(null);
  useEffect(() => { setDraft(null); }, [urlParams]);
  const params = draft || urlParams;
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const page = Math.max(1, parseInt(params.get('page'), 10) || 1);
  const sort = SORTS.some(([v]) => v === params.get('sort')) ? params.get('sort') : 'recommended';

  const filters = useMemo(() => readFilters(params), [params]);
  const facetQuery = useMemo(() => apiFilterQuery(params).toString(), [params]);

  const [categories, setCategories] = useState([]);
  const [data, setData] = useState({ items: [], total: 0, pages: 1 });
  const [loaded, setLoaded] = useState(false); // true once any list answer arrived
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [facets, setFacets] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false); // small screens only
  const headRef = useRef(null);

  useEffect(() => { api('/categories').then(setCategories).catch(() => {}); }, []);

  // Products: reload when filters, sorting or the page change. The previous results stay (dimmed) meanwhile.
  useEffect(() => {
    let stale = false;
    setLoading(true);
    const query = new URLSearchParams(facetQuery);
    query.set('page', String(page));
    query.set('limit', String(PAGE_SIZE));
    if (sort !== 'recommended') query.set('sort', sort);
    api(`/products?${query}`)
      .then((d) => {
        if (stale) return;
        setData({ items: Array.isArray(d?.items) ? d.items : [], total: Number(d?.total) || 0, pages: Number(d?.pages) || 1 });
        setError(false);
        setLoaded(true);
      })
      .catch((e) => { if (!stale) { setError(true); toast.error(e.message || 'Could not load products.'); } })
      .finally(() => !stale && setLoading(false));
    return () => { stale = true; };
  }, [facetQuery, page, sort, toast]);

  // Filter options: reload only when a filter changes (not for sorting or paging). If this request fails
  // the sidebar keeps what it had (or stays empty) and the product list still works.
  useEffect(() => {
    let stale = false;
    api(`/products/facets${facetQuery ? `?${facetQuery}` : ''}`)
      .then((d) => { if (!stale) setFacets(d && typeof d === 'object' ? d : null); })
      .catch(() => {});
    return () => { stale = true; };
  }, [facetQuery]);

  // Change the address bar; any filter or sorting change goes back to page 1.
  const update = (fn) => {
    const next = new URLSearchParams(params);
    fn(next);
    next.delete('page');
    setDraft(next);
    setParams(next);
  };

  const toggleValue = (key, value) => update((next) => {
    const cur = next.getAll(key);
    next.delete(key);
    (cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value]).forEach((v) => next.append(key, v));
  });

  const actions = {
    toggle: toggleValue,
    toggleAttr: (name, value) => toggleValue(ATTR + name, value),
    setDiscount: (value) => update((next) => { if (value) next.set('discount', value); else next.delete('discount'); }),
    setPrice: (lo, hi, full) => update((next) => {
      if (full) { next.delete('minPrice'); next.delete('maxPrice'); } else { next.set('minPrice', String(lo)); next.set('maxPrice', String(hi)); }
    }),
    clearPrice: () => update((next) => { next.delete('minPrice'); next.delete('maxPrice'); }),
    clearAll: () => update((next) => {
      [...next.keys()].forEach((k) => {
        if (['brand', 'color', 'minPrice', 'maxPrice', 'discount'].includes(k) || k.startsWith(ATTR)) next.delete(k);
      });
    }),
  };

  const setSort = (value) => update((next) => { if (value && value !== 'recommended') next.set('sort', value); else next.delete('sort'); });

  const goToPage = (p) => {
    const next = new URLSearchParams(params);
    if (p > 1) next.set('page', String(p)); else next.delete('page');
    setDraft(next);
    setParams(next);
    headRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Applied-filter chips, in the order Brand, Colour, Price, Discount, attributes.
  const chips = [
    ...filters.brands.map((v) => ({ key: `brand:${v}`, text: v, remove: () => toggleValue('brand', v) })),
    ...filters.colors.map((v) => ({ key: `color:${v}`, text: v, remove: () => toggleValue('color', v) })),
  ];
  if (filters.minPrice !== null || filters.maxPrice !== null) {
    const lo = filters.minPrice ?? Math.floor(Number(facets?.price?.min) || 0);
    const text = filters.maxPrice !== null
      ? priceRangeText(money, lo, filters.maxPrice)
      : `${wholeMoney(money, lo)} and above`;
    chips.push({ key: 'price', text, remove: actions.clearPrice });
  }
  if (filters.discount) {
    chips.push({ key: 'discount', text: discountText(filters.discount), remove: () => actions.setDiscount('') });
  }
  Object.entries(filters.attrs).forEach(([name, values]) => values.forEach((v) => {
    chips.push({ key: `attr:${name}:${v}`, text: `${name}: ${v}`, remove: () => actions.toggleAttr(name, v) });
  }));
  const hasFilters = chips.length > 0;

  const categoryName = categories.find((c) => c._id === category)?.name;
  const title = q ? `Results for "${q}"` : category ? categoryName || 'Products' : 'All products';
  const crumbs = [];
  if (category) crumbs.push({ text: categoryName || 'Products', to: `/?category=${encodeURIComponent(category)}` });
  if (q) crumbs.push({ text: 'Search', to: `/?q=${encodeURIComponent(q)}${category ? `&category=${encodeURIComponent(category)}` : ''}` });
  if (crumbs.length === 0) crumbs.push({ text: 'All products', to: '/?all=1' });

  const empty = loaded && !loading && !error && data.items.length === 0;

  return (
    <div className="plp" data-testid="plp">
      <nav className="plp-crumbs" aria-label="Breadcrumb">
        <ol>
          <li><Link to="/">Home</Link></li>
          {crumbs.map((c, i) => (
            <li key={c.text}>
              <Link to={c.to} aria-current={i === crumbs.length - 1 ? 'page' : undefined}>{c.text}</Link>
            </li>
          ))}
        </ol>
      </nav>

      <div className="list-head plp-head" ref={headRef}>
        <h1 data-testid="plp-title">{title}</h1>
        <span className="muted plp-count" data-testid="plp-count" aria-live="polite">
          {loaded && !error ? `${data.total} ${data.total === 1 ? 'item' : 'items'}` : ''}
        </span>
      </div>

      <div className="plp-layout">
        <FiltersSidebar
          id="plp-filters" open={filtersOpen} facets={facets} filters={filters}
          hasFilters={hasFilters} actions={actions} money={money}
        />

        <div className="plp-main">
          <div className="plp-topbar">
            <button
              type="button" className="filters-toggle" data-testid="filters-toggle"
              aria-expanded={filtersOpen} aria-controls="plp-filters"
              onClick={() => setFiltersOpen((o) => !o)}
            >Filters{hasFilters && <span className="attr-picked" aria-hidden="true">{chips.length}</span>}</button>
            <AttributeChips attributes={facets?.attributes} selected={filters.attrs} onToggle={actions.toggleAttr} />
            <label className="plp-sort">Sort by{' '}
              <select data-testid="sort-select" value={sort} onChange={(e) => setSort(e.target.value)}>
                {SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>

          {hasFilters && (
            <ul className="applied-filters" data-testid="applied-filters" aria-label="Applied filters">
              {chips.map((c) => (
                <li className="applied-chip" data-testid="applied-chip" key={c.key}>
                  <span>{c.text}</span>
                  <button type="button" aria-label={`Remove filter ${c.text}`} onClick={c.remove} />
                </li>
              ))}
            </ul>
          )}

          {error && !loading && <p className="muted center pad">Products could not be loaded.</p>}
          {loading && !loaded && <p className="muted center pad">Loading…</p>}
          {empty && (
            <div className="center pad plp-empty">
              <p className="muted">No products found{q ? ` for "${q}"` : ''}. Try a different word or category.</p>
              {hasFilters && <button type="button" className="btn ghost" onClick={actions.clearAll}>Clear all filters</button>}
            </div>
          )}
          <div className={`grid products${loading ? ' is-loading' : ''}`} aria-busy={loading}>
            {data.items.map((p) => <ProductCard key={p._id} product={p} listing />)}
          </div>
          <Pagination page={page} pages={data.pages} onChange={goToPage} />
        </div>
      </div>
    </div>
  );
}
