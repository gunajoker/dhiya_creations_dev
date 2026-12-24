import { useEffect, useState, useCallback } from 'react';
import { api, imageSrc } from '../../lib/api.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import { ErrorMsg, Modal, Pagination, ProductImage } from '../../components/Common.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import ProductSheetTools, { SheetToolsTip } from '../../components/admin/ProductSheetTools.jsx';
import './product-form.css';

const blank = { name: '', description: '', price: '', stock: '0', category: '', active: true, image: '', attrs: [], brand: '', mrp: '', colors: [] };
const noOptions = { brands: [], colors: [], attributes: [] };
const MAX_COLOURS = 10;

// Adds the typed text (one colour, or several separated by commas) to the list, skipping repeats.
// A colour the shop already knows keeps its existing spelling.
function addColours(list, text, known) {
  const next = [...list];
  for (const part of text.split(',')) {
    const typed = part.trim().slice(0, 30).trim();
    const same = (c) => c.toLowerCase() === typed.toLowerCase();
    if (!typed || next.some(same) || next.length >= MAX_COLOURS) continue;
    next.push(known.find(same) || typed);
  }
  return next;
}

const Suggestions = ({ id, values }) => (
  <datalist id={id}>{values.map((x) => <option key={x} value={x} />)}</datalist>
);

function ProductForm({ product, categories, options, onSaved, onClose, onCategoryAdded }) {
  const toast = useToast();
  const [v, setV] = useState(
    product
      ? { name: product.name, description: product.description || '', price: String(product.price), stock: String(product.stock),
          category: product.category?._id || '', active: product.active, image: product.image || '',
          attrs: Object.entries(product.attributes || {}),
          brand: product.brand || '', mrp: product.mrp ? String(product.mrp) : '', colors: product.colors || [] }
      : { ...blank, category: categories[0]?._id || '' }
  );
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [creatingCat, setCreatingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [addingCat, setAddingCat] = useState(false);
  const set = (k) => (e) => { setError(''); setV({ ...v, [k]: e.target.value }); };
  const setAttr = (i, idx, val) => setV({ ...v, attrs: v.attrs.map((a, n) => (n === i ? a.map((x, m) => (m === idx ? val : x)) : a)) });

  const [colour, setColour] = useState(''); // text typed in the colour box, not yet a chip

  const commitColour = (text) => {
    setV((s) => ({ ...s, colors: addColours(s.colors, text, options.colors) }));
    setColour('');
  };
  const discount = Number(v.price) > 0 && Number(v.mrp) > Number(v.price)
    ? Math.round(((Number(v.mrp) - Number(v.price)) / Number(v.mrp)) * 100)
    : 0;
  const attrValues = (name) =>
    options.attributes.find((a) => a.name.toLowerCase() === name.trim().toLowerCase())?.values || [];

  const addCategory = async () => {
    const name = newCatName.trim();
    if (!name || addingCat) return;
    setAddingCat(true);
    try {
      const cat = await api('/categories', { method: 'POST', body: { name } });
      toast.success(`Category "${name}" added`);
      setCreatingCat(false);
      setNewCatName('');
      onCategoryAdded(cat);
      setV((s) => ({ ...s, category: cat._id }));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAddingCat(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (Number(v.mrp) > 0 && Number(v.mrp) < Number(v.price)) {
      setError('MRP cannot be lower than the price');
      return;
    }
    setBusy(true);
    const form = new FormData();
    form.set('name', v.name);
    form.set('description', v.description);
    form.set('price', v.price);
    form.set('stock', v.stock);
    form.set('category', v.category);
    form.set('active', String(v.active));
    form.set('image', v.image);
    form.set('attributes', JSON.stringify(Object.fromEntries(v.attrs.filter(([k, x]) => k.trim() && x.trim()))));
    form.set('brand', v.brand.trim());
    form.set('mrp', v.mrp);
    // Text still in the colour box counts too, so it is not lost when "Add" was not pressed.
    form.set('colors', JSON.stringify(addColours(v.colors, colour, options.colors)));
    if (file) form.set('imageFile', file);
    try {
      await api(product ? `/products/${product._id}` : '/products', { method: product ? 'PUT' : 'POST', form });
      toast.success(product ? `Product "${v.name}" updated` : `Product "${v.name}" added`);
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form className="form grid2" onSubmit={submit}>
      <label className="span2">Name *<input value={v.name} onChange={set('name')} required maxLength={150} /></label>
      <label>Brand<input value={v.brand} onChange={set('brand')} maxLength={60} list="product-brands" autoComplete="off" /></label>
      <Suggestions id="product-brands" values={options.brands} />
      <label>Category *
        <select value={v.category} onChange={set('category')} required>
          <option value="" disabled>Select…</option>
          {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        <button type="button" className="link" onClick={() => setCreatingCat((on) => !on)}>+ New category</button>
      </label>
      {creatingCat && (
        <div className="span2 row">
          <input
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCategory(); } }}
            placeholder="New category name"
            maxLength={60}
            aria-label="New category name"
            autoFocus
          />
          <button type="button" className="btn primary" onClick={addCategory} disabled={!newCatName.trim() || addingCat}>Add</button>
          <button type="button" className="btn ghost" onClick={() => { setCreatingCat(false); setNewCatName(''); }}>Cancel</button>
        </div>
      )}
      <label>Price *<input type="number" min="0" step="0.01" value={v.price} onChange={set('price')} required /></label>
      <div className="product-field">
        <label>MRP<input type="number" min="0" step="0.01" value={v.mrp} onChange={set('mrp')} aria-describedby="product-mrp-hint" /></label>
        <div className="product-field-note">
          <span id="product-mrp-hint" className="muted small">price before discount</span>
          <span className="discount-preview" data-testid="discount-preview">{discount > 0 ? `${discount}% off` : ''}</span>
        </div>
      </div>
      <label>Stock *<input type="number" min="0" step="1" value={v.stock} onChange={set('stock')} required /></label>
      <label className="check"><input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /> Visible to shoppers</label>
      <div className="span2 product-field">
        <span className="field-title">Colours <span className="muted small">(colour variants, up to {MAX_COLOURS})</span></span>
        <div className="colour-add">
          <input
            value={colour}
            onChange={(e) => (e.target.value.includes(',') ? commitColour(e.target.value) : setColour(e.target.value))}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitColour(colour); } }}
            list="product-colours"
            autoComplete="off"
            aria-label="Add colour"
            placeholder={v.colors.length >= MAX_COLOURS ? 'Colour limit reached' : 'e.g. Blue'}
            disabled={v.colors.length >= MAX_COLOURS}
          />
          <button type="button" className="btn ghost" aria-label="Add this colour" onClick={() => commitColour(colour)} disabled={!colour.trim()}>Add</button>
        </div>
        <Suggestions id="product-colours" values={options.colors.filter((c) => !v.colors.some((x) => x.toLowerCase() === c.toLowerCase()))} />
        {v.colors.length > 0 && (
          <ul className="colour-chips">
            {v.colors.map((c) => (
              <li className="colour-chip" data-testid="colour-chip" key={c}>
                {c}
                <button type="button" aria-label={`Remove colour ${c}`} onClick={() => setV({ ...v, colors: v.colors.filter((x) => x !== c) })}>✕</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <label className="span2">Description<textarea rows={3} value={v.description} onChange={set('description')} maxLength={3000} /></label>

      <label>Upload image (JPG/PNG/WEBP, max 3 MB)<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => setFile(e.target.files[0] || null)} /></label>
      <label>…or image URL<input value={v.image} onChange={set('image')} placeholder="https://…" /></label>
      {(file || v.image) && <div className="span2"><img className="preview" src={file ? URL.createObjectURL(file) : imageSrc(v.image)} alt="Preview" /></div>}

      <div className="span2">
        <strong>Filter details</strong> <span className="muted small">(shown as filters in the shop, e.g. Collar: Spread)</span>
        <Suggestions id="product-attr-names" values={options.attributes.map((a) => a.name)} />
        {v.attrs.map(([k, val], i) => (
          <div className="row" key={i}>
            <input placeholder="Name (e.g. Size)" value={k} onChange={(e) => setAttr(i, 0, e.target.value)} list="product-attr-names" autoComplete="off" />
            <input placeholder="Value (e.g. XL)" value={val} onChange={(e) => setAttr(i, 1, e.target.value)} list={`product-attr-values-${i}`} autoComplete="off" />
            <Suggestions id={`product-attr-values-${i}`} values={attrValues(k)} />
            <button type="button" className="btn ghost" onClick={() => setV({ ...v, attrs: v.attrs.filter((_, n) => n !== i) })} aria-label="Remove detail">✕</button>
          </div>
        ))}
        <button type="button" className="btn ghost" onClick={() => setV({ ...v, attrs: [...v.attrs, ['', '']] })}>+ Add detail</button>
      </div>

      <div className="span2"><ErrorMsg>{error}</ErrorMsg></div>
      <div className="span2 row">
        <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : product ? 'Save changes' : 'Add product'}</button>
        <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}

const noFilters = { category: '', brand: '', stock: '', status: '', sort: '' };

export default function Products() {
  const { money } = useSettings();
  const [data, setData] = useState({ items: [], pages: 1, total: 0 });
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(noFilters); // category, brand, stock, status, sort
  const setFilter = (k) => (e) => { setFilters((f) => ({ ...f, [k]: e.target.value })); setPage(1); };
  const filtersOn = Object.values(filters).some(Boolean);
  const [editing, setEditing] = useState(null); // null | 'new' | product
  const toast = useToast();
  const [options, setOptions] = useState(noOptions); // suggestions for brand, colours and filter details

  // Suggestions are optional: if this fails the form still works, just without them.
  const loadOptions = useCallback(() => {
    api('/products/options')
      .then((o) => setOptions({ brands: o?.brands || [], colors: o?.colors || [], attributes: o?.attributes || [] }))
      .catch(() => {});
  }, []);

  const load = useCallback(() => {
    const params = new URLSearchParams({ all: '1', page, limit: 15 });
    if (query) params.set('search', query);
    for (const [k, val] of Object.entries(filters)) if (val) params.set(k, val);
    api(`/products?${params}`).then(setData).catch((e) => toast.error(e.message));
  }, [page, query, filters, toast]);

  useEffect(load, [load]);
  useEffect(loadOptions, [loadOptions]);
  useEffect(() => { api('/categories').then(setCategories).catch(() => {}); }, []);
  useEffect(() => {
    const t = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.name}"? Past orders keep their copy of the item.`)) return;
    try {
      await api(`/products/${p._id}`, { method: 'DELETE' });
      toast.success(`Deleted "${p.name}"`);
      load();
    } catch (e) {
      toast.error(e.message);
    }
  };

  return (
    <div>
      <div className="row between wrap">
        <h1>Products</h1>
        <div className="row wrap">
          <ProductSheetTools onImported={() => { load(); loadOptions(); api('/categories').then(setCategories).catch(() => {}); }} />
          <button className="btn primary" onClick={() => setEditing('new')}>+ Add product</button>
        </div>
      </div>
      <SheetToolsTip />
      {categories.length === 0 && <p className="notice">No categories yet - you can create one from inside the product form.</p>}
      <input className="search" type="search" placeholder="Search products…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search products" />

      <div className="product-filters" data-testid="product-filters">
        <label>Category
          <select value={filters.category} onChange={setFilter('category')} data-testid="filter-category" aria-label="Filter by category">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </label>
        <label>Brand
          <select value={filters.brand} onChange={setFilter('brand')} data-testid="filter-brand" aria-label="Filter by brand">
            <option value="">All brands</option>
            {options.brands.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </label>
        <label>Stock
          <select value={filters.stock} onChange={setFilter('stock')} data-testid="filter-stock" aria-label="Filter by stock">
            <option value="">Any quantity</option>
            <option value="in">In stock</option>
            <option value="low">Low stock (1 to 5)</option>
            <option value="out">Out of stock</option>
          </select>
        </label>
        <label>Status
          <select value={filters.status} onChange={setFilter('status')} data-testid="filter-status" aria-label="Filter by status">
            <option value="">Visible and hidden</option>
            <option value="visible">Visible</option>
            <option value="hidden">Hidden</option>
          </select>
        </label>
        <label>Sort by
          <select value={filters.sort} onChange={setFilter('sort')} data-testid="sort-products" aria-label="Sort products">
            <option value="">Recommended</option>
            <option value="new">Newest first</option>
            <option value="name">Name: A to Z</option>
            <option value="stock_asc">Stock: low to high</option>
            <option value="stock_desc">Stock: high to low</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
          </select>
        </label>
        {filtersOn && <button type="button" className="btn ghost" data-testid="clear-filters" onClick={() => { setFilters(noFilters); setPage(1); }}>Clear filters</button>}
        <span className="muted product-count" data-testid="product-count" aria-live="polite">{data.total} {data.total === 1 ? 'product' : 'products'}</span>
      </div>

      <div className="table-wrap card">
        <table>
          <thead><tr><th></th><th>Name</th><th>Brand</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {data.items.map((p) => (
              <tr key={p._id}>
                <td><ProductImage product={p} className="thumb sm" /></td>
                <td>{p.name}</td>
                <td>{p.brand}</td>
                <td>{p.category?.name}</td>
                <td className="nowrap">{money(p.price)}{p.mrp > p.price && <s className="price-was">{money(p.mrp)}</s>}</td>
                <td className={p.stock <= 5 ? 'text-danger' : ''}>{p.stock}</td>
                <td>{p.active ? 'Visible' : <span className="muted">Hidden</span>}</td>
                <td className="nowrap">
                  <button className="btn ghost" onClick={() => setEditing(p)}>Edit</button>
                  <button className="btn ghost danger" onClick={() => remove(p)}>Delete</button>
                </td>
              </tr>
            ))}
            {data.items.length === 0 && <tr><td colSpan="8" className="muted center">{filtersOn || query ? 'No products match these filters.' : 'No products yet.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pages={data.pages} onChange={setPage} />

      {editing && (
        <Modal title={editing === 'new' ? 'Add product' : 'Edit product'} onClose={() => setEditing(null)}>
          <ProductForm product={editing === 'new' ? null : editing} categories={categories} options={options} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); loadOptions(); }} onCategoryAdded={(cat) => setCategories((list) => [...list, cat].sort((a, b) => a.name.localeCompare(b.name)))} />
        </Modal>
      )}
    </div>
  );
}
