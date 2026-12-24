import { useState } from 'react';
import PriceSlider from './PriceSlider.jsx';
import { discountText, swatchColor, wholeMoney } from './format.js';

// Facet options plus anything ticked in the address bar that the server no longer lists (shown with count 0),
// so a selected filter can always be seen and un-ticked.
export function withSelected(options, selected) {
  const list = Array.isArray(options) ? options.filter((o) => o && o.value !== undefined && o.value !== '') : [];
  const known = new Set(list.map((o) => String(o.value)));
  return [...list, ...selected.filter((v) => !known.has(String(v))).map((value) => ({ value, count: 0 }))];
}

// A group of checkboxes (brand, colour): the first `limit` options, then "+ N more"; optional search box.
// Which options are expanded and the search text are local state, so they survive result reloads.
function CheckGroup({ testid, legend, options, selected, onToggle, limit, moreTestid, searchLabel, searchTestid, searchPlaceholder, swatch = false }) {
  const [expanded, setExpanded] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [text, setText] = useState('');

  if (options.length === 0) return null;

  const needle = text.trim().toLowerCase();
  const isOn = (v) => selected.includes(String(v));
  let visible;
  let hidden = 0;
  if (needle) {
    visible = options.filter((o) => String(o.value).toLowerCase().includes(needle));
  } else if (expanded) {
    visible = options;
  } else {
    // Collapsed: the first few, plus any ticked option further down the list.
    visible = options.filter((o, i) => i < limit || isOn(o.value));
    hidden = options.length - visible.length;
  }

  return (
    <fieldset className="filter-group" data-testid={testid}>
      <legend>{legend}</legend>
      {searchLabel && (
        <button
          type="button" className="filter-search-toggle" aria-label={searchLabel} aria-expanded={searchOpen}
          onClick={() => { setSearchOpen((o) => !o); setText(''); }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" />
          </svg>
        </button>
      )}
      {searchOpen && (
        <input
          type="search" className="filter-search" data-testid={searchTestid} placeholder={searchPlaceholder}
          aria-label={searchPlaceholder} value={text} autoFocus
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape') { setSearchOpen(false); setText(''); } }}
        />
      )}
      <div className="filter-options">
        {visible.map((o) => (
          <label className="filter-opt" key={o.value}>
            <input type="checkbox" value={o.value} checked={isOn(o.value)} onChange={() => onToggle(String(o.value))} />
            {swatch && <span className="swatch" style={{ background: swatchColor(o.value) }} aria-hidden="true" />}
            <span className="opt-name">{o.value}</span>{' '}
            <span className="count">({o.count ?? 0})</span>
          </label>
        ))}
        {needle && visible.length === 0 && <p className="filter-none">No match</p>}
      </div>
      {!needle && (hidden > 0 || expanded) && options.length > limit && (
        <button type="button" className="filter-more" data-testid={moreTestid} aria-expanded={expanded} onClick={() => setExpanded((e) => !e)}>
          {expanded ? 'Show less' : `+ ${hidden} more`}
        </button>
      )}
    </fieldset>
  );
}

// Left column of the listing page. Every option comes from GET /api/products/facets (`facets`);
// `filters` is what the address bar currently selects; `actions` change the address bar.
export default function FiltersSidebar({ id, open, facets, filters, hasFilters, actions, money }) {
  const brands = withSelected(facets?.brands, filters.brands);
  const colors = withSelected(facets?.colors, filters.colors);
  const discounts = withSelected(facets?.discounts, filters.discount ? [filters.discount] : [])
    .map((d) => ({ ...d, value: Number(d.value) }))
    .filter((d) => Number.isFinite(d.value) && d.value > 0)
    .sort((a, b) => a.value - b.value);

  const pMin = Math.floor(Number(facets?.price?.min));
  const pMax = Math.ceil(Number(facets?.price?.max));
  const hasPrice = Number.isFinite(pMin) && Number.isFinite(pMax) && pMax > pMin;

  return (
    <aside id={id} className={`plp-filters${open ? ' open' : ''}`} data-testid="filters" aria-label="Filters">
      <div className="filters-head">
        <h2>Filters</h2>
        {hasFilters && <button type="button" className="clear-all" data-testid="clear-all" onClick={actions.clearAll}>CLEAR ALL</button>}
      </div>

      <CheckGroup
        testid="filter-brand" legend="Brand" options={brands} selected={filters.brands} limit={8} moreTestid="brand-more"
        searchLabel="Search brands" searchTestid="brand-search" searchPlaceholder="Search brand"
        onToggle={(v) => actions.toggle('brand', v)}
      />

      {hasPrice && (
        <fieldset className="filter-group" data-testid="filter-price">
          <legend>Price</legend>
          <PriceSlider
            min={pMin} max={pMax} valueMin={filters.minPrice} valueMax={filters.maxPrice}
            format={(n) => wholeMoney(money, n)} onCommit={actions.setPrice}
          />
        </fieldset>
      )}

      <CheckGroup
        testid="filter-color" legend="Color" options={colors} selected={filters.colors} limit={7} moreTestid="color-more" swatch
        onToggle={(v) => actions.toggle('color', v)}
      />

      {discounts.length > 0 && (
        <fieldset className="filter-group" data-testid="filter-discount">
          <legend>Discount range</legend>
          <div className="filter-options">
            {discounts.map((d) => (
              <label className="filter-opt" key={d.value}>
                <input
                  type="radio" name="discount" value={d.value}
                  checked={Number(filters.discount) === d.value}
                  onChange={() => actions.setDiscount(String(d.value))}
                />
                <span className="opt-name">{discountText(d.value)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </aside>
  );
}
