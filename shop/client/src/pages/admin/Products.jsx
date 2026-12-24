import { useEffect, useState, useCallback } from 'react';
import { api, imageSrc } from '../../lib/api.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import { ErrorMsg, Modal, Pagination, ProductImage } from '../../components/Common.jsx';
import { useToast } from '../../context/ToastContext.jsx';

const blank = { name: '', description: '', price: '', stock: '0', category: '', active: true, image: '', attrs: [] };

function ProductForm({ product, categories, onSaved, onClose, onCategoryAdded }) {
  const toast = useToast();
  const [v, setV] = useState(
    product
      ? { name: product.name, description: product.description || '', price: String(product.price), stock: String(product.stock),
          category: product.category?._id || '', active: product.active, image: product.image || '',
          attrs: Object.entries(product.attributes || {}) }
      : { ...blank, category: categories[0]?._id || '' }
  );
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [creatingCat, setCreatingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [addingCat, setAddingCat] = useState(false);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const setAttr = (i, idx, val) => setV({ ...v, attrs: v.attrs.map((a, n) => (n === i ? a.map((x, m) => (m === idx ? val : x)) : a)) });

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
      <label>Price *<input type="number" min="0" step="0.01" value={v.price} onChange={set('price')} required /></label>
      <label>Stock *<input type="number" min="0" step="1" value={v.stock} onChange={set('stock')} required /></label>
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
      <label className="check"><input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /> Visible to shoppers</label>
      <label className="span2">Description<textarea rows={3} value={v.description} onChange={set('description')} maxLength={3000} /></label>

      <label>Upload image (JPG/PNG/WEBP, max 3 MB)<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => setFile(e.target.files[0] || null)} /></label>
      <label>…or image URL<input value={v.image} onChange={set('image')} placeholder="https://…" /></label>
      {(file || v.image) && <div className="span2"><img className="preview" src={file ? URL.createObjectURL(file) : imageSrc(v.image)} alt="Preview" /></div>}

      <div className="span2">
        <strong>Extra details</strong> <span className="muted small">(optional: size, colour, brand…)</span>
        {v.attrs.map(([k, val], i) => (
          <div className="row" key={i}>
            <input placeholder="Name (e.g. Size)" value={k} onChange={(e) => setAttr(i, 0, e.target.value)} />
            <input placeholder="Value (e.g. XL)" value={val} onChange={(e) => setAttr(i, 1, e.target.value)} />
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

export default function Products() {
  const { money } = useSettings();
  const [data, setData] = useState({ items: [], pages: 1, total: 0 });
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // null | 'new' | product
  const toast = useToast();

  const load = useCallback(() => {
    const params = new URLSearchParams({ all: '1', page, limit: 15 });
    if (query) params.set('search', query);
    api(`/products?${params}`).then(setData).catch((e) => toast.error(e.message));
  }, [page, query, toast]);

  useEffect(load, [load]);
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
        <button className="btn primary" onClick={() => setEditing('new')}>+ Add product</button>
      </div>
      {categories.length === 0 && <p className="notice">No categories yet - you can create one from inside the product form.</p>}
      <input className="search" type="search" placeholder="Search products…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search products" />

      <div className="table-wrap card">
        <table>
          <thead><tr><th></th><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {data.items.map((p) => (
              <tr key={p._id}>
                <td><ProductImage product={p} className="thumb sm" /></td>
                <td>{p.name}</td>
                <td>{p.category?.name}</td>
                <td>{money(p.price)}</td>
                <td className={p.stock <= 5 ? 'text-danger' : ''}>{p.stock}</td>
                <td>{p.active ? 'Visible' : <span className="muted">Hidden</span>}</td>
                <td className="nowrap">
                  <button className="btn ghost" onClick={() => setEditing(p)}>Edit</button>
                  <button className="btn ghost danger" onClick={() => remove(p)}>Delete</button>
                </td>
              </tr>
            ))}
            {data.items.length === 0 && <tr><td colSpan="7" className="muted center">No products yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pages={data.pages} onChange={setPage} />

      {editing && (
        <Modal title={editing === 'new' ? 'Add product' : 'Edit product'} onClose={() => setEditing(null)}>
          <ProductForm product={editing === 'new' ? null : editing} categories={categories} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} onCategoryAdded={(cat) => setCategories((list) => [...list, cat].sort((a, b) => a.name.localeCompare(b.name)))} />
        </Modal>
      )}
    </div>
  );
}
