import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useToast } from '../context/ToastContext.jsx';
import ProductCard from '../components/listing/ProductCard.jsx';
import ProductListing from '../components/listing/ProductListing.jsx';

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

  return (
    <>
      <div className="all-products-bar">
        <Link className="all-products-link" to="/?all=1">All products →</Link>
      </div>
      {sections.map(({ category, items, total }) => (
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
      ))}
    </>
  );
}

// The address bar decides what the shop shows: a search word, a category, "all products" or any filter
// opens the listing page (components/listing/ProductListing.jsx); otherwise the home sections.
//   /?q=shoes   /?category=<id>   /?all=1   /?category=<id>&brand=Roadster&sort=price_asc&page=2
const FILTER_KEYS = ['brand', 'color', 'minPrice', 'maxPrice', 'discount'];

export default function Shop() {
  const [params] = useSearchParams();
  const listing = params.get('q') || params.get('category') || params.get('all') === '1'
    || FILTER_KEYS.some((k) => params.get(k)) || [...params.keys()].some((k) => k.startsWith('attr.'));
  return listing ? <ProductListing /> : <HomeSections />;
}
