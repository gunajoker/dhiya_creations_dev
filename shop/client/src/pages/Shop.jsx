import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useCart } from '../context/CartContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Pagination, ProductImage, Qty } from '../components/Common.jsx';

function ProductCard({ product }) {
  const { add } = useCart();
  const { money } = useSettings();
  const toast = useToast();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const out = product.stock <= 0;

  const onAdd = () => {
    add(product, qty);
    toast.success(`Added ${qty} × ${product.name} to cart`);
    setAdded(true);
    setQty(1);
    setTimeout(() => setAdded(false), 1200);
  };

  return (
    <article className="card product">
      <ProductImage product={product} />
      <div className="product-body">
        <span className="product-cat">{product.category?.name}</span>
        <h3>{product.name}</h3>
        {product.description && <p className="muted small clamp">{product.description}</p>}
        {product.attributes && Object.keys(product.attributes).length > 0 && (
          <p className="small attrs">{Object.entries(product.attributes).map(([k, v]) => `${k}: ${v}`).join(' · ')}</p>
        )}
        <div className="price-row">
          <strong>{money(product.price)}</strong>
          {out ? <span className="stock out">Out of stock</span> : product.stock <= 5 ? <span className="stock low">Only {product.stock} left</span> : null}
        </div>
        {!out && (
          <div className="row">
            <Qty value={qty} max={Math.min(99, product.stock)} onChange={setQty} />
            <button className="btn primary grow" onClick={onAdd}>{added ? 'Added ✓' : 'Add to cart'}</button>
          </div>
        )}
      </div>
    </article>
  );
}

// Home page with nothing selected: one section per category (newest products first),
// each with a "View all" link to that category's full list.
function HomeSections() {
  const toast = useToast();
  const [sections, setSections] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let stale = false;
    api('/products/home?perCategory=8')
      .then((d) => { if (!stale) setSections(d); })
      .catch((e) => { if (!stale) { setError(true); toast.error(e.message || 'Could not load products.'); } });
    return () => { stale = true; };
  }, [toast]);

  if (error) return <p className="muted center pad">Products could not be loaded.</p>;
  if (!sections) return <p className="muted center pad">Loading…</p>;
  if (sections.length === 0) return <p className="muted center pad">No products yet. Please check back soon.</p>;

  return sections.map(({ category, items, total }) => (
    <section className="cat-section" key={category._id} aria-label={category.name}>
      <div className="list-head">
        <h2>{category.name}</h2>
        <span className="muted">{total} {total === 1 ? 'item' : 'items'}</span>
        <Link className="view-all" to={`/?category=${category._id}`}>View all →</Link>
      </div>
      <div className="grid products">
        {items.map((p) => <ProductCard key={p._id} product={p} />)}
      </div>
    </section>
  ));
}

// A search result or one category's full list, paged. What to show comes from the address bar
// (set by the top bar's search box and category links): /?q=shoes&category=<id>&page=2
function ProductList() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const page = Math.max(1, parseInt(params.get('page'), 10) || 1);

  const [categories, setCategories] = useState([]);
  const [data, setData] = useState({ items: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const headRef = useRef(null);

  useEffect(() => { api('/categories').then(setCategories).catch(() => {}); }, []);

  useEffect(() => {
    let stale = false;
    setLoading(true);
    const query = new URLSearchParams({ page, limit: 18 });
    if (q) query.set('search', q);
    if (category) query.set('category', category);
    api(`/products?${query}`)
      .then((d) => { if (!stale) { setData(d); setError(false); } })
      .catch((e) => { if (!stale) { setError(true); toast.error(e.message || 'Could not load products.'); } })
      .finally(() => !stale && setLoading(false));
    return () => { stale = true; };
  }, [q, category, page, toast]);

  const goToPage = (p) => {
    const next = new URLSearchParams(params);
    if (p > 1) next.set('page', String(p)); else next.delete('page');
    setParams(next);
    headRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const categoryName = categories.find((c) => c._id === category)?.name;
  const title = q ? `Results for "${q}"` : categoryName || 'Products';

  return (
    <div>
      <div className="list-head" ref={headRef}>
        <h1>{title}</h1>
        {!loading && !error && <span className="muted">{data.total} {data.total === 1 ? 'item' : 'items'}</span>}
      </div>

      {error && !loading && <p className="muted center pad">Products could not be loaded.</p>}
      {loading && <p className="muted center pad">Loading…</p>}
      {!loading && !error && data.items.length === 0 && (
        <p className="muted center pad">No products found{q ? ` for "${q}"` : ''}. Try a different word or category.</p>
      )}
      <div className="grid products" style={{ opacity: loading ? 0.5 : 1 }}>
        {data.items.map((p) => <ProductCard key={p._id} product={p} />)}
      </div>
      <Pagination page={page} pages={data.pages} onChange={goToPage} />
    </div>
  );
}

export default function Shop() {
  const [params] = useSearchParams();
  return params.get('q') || params.get('category') ? <ProductList /> : <HomeSections />;
}
