import { useState } from 'react';
import { useCart } from '../../context/CartContext.jsx';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { ProductImage, Qty } from '../Common.jsx';
import { compactCount } from './format.js';
import '../../pages/listing.css';

// One product tile. Used by the home page sections and by the listing page (`listing` = the denser
// listing look: no description / attribute line). Brand, MRP, discount and rating are optional:
// products saved before those fields existed simply do not show them.
export default function ProductCard({ product, listing = false }) {
  const { add } = useCart();
  const { money } = useSettings();
  const toast = useToast();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const out = product.stock <= 0;

  const price = Number(product.price) || 0;
  const mrp = Number(product.mrp) || 0;
  const discount = Number(product.discount) || (mrp > price && mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0);
  const showMrp = discount > 0 && mrp > price;
  const rating = Number(product.rating) || 0;
  const ratingCount = Number(product.ratingCount) || 0;
  const brand = (product.brand || '').trim();

  const onAdd = () => {
    add(product, qty);
    toast.success(`Added ${qty} × ${product.name} to cart`);
    setAdded(true);
    setQty(1);
    setTimeout(() => setAdded(false), 1200);
  };

  return (
    <article className={`card product${brand ? ' has-brand' : ''}`} data-testid="product-card">
      <div className="card-media">
        <ProductImage product={product} />
        {rating > 0 && (
          <span className="card-rating" data-testid="card-rating" title={`Rated ${rating.toFixed(1)} out of 5`}>
            {Number(rating.toFixed(1))} <span className="star" aria-hidden="true">★</span>
            {ratingCount > 0 && <> | {compactCount(ratingCount)}</>}
          </span>
        )}
      </div>
      <div className="product-body">
        {brand
          ? <span className="card-brand" data-testid="card-brand">{brand}</span>
          : product.category?.name && <span className="product-cat">{product.category.name}</span>}
        <h3>{product.name}</h3>
        {!listing && product.description && <p className="muted small clamp">{product.description}</p>}
        {!listing && product.attributes && Object.keys(product.attributes).length > 0 && (
          <p className="small attrs">{Object.entries(product.attributes).map(([k, v]) => `${k}: ${v}`).join(' · ')}</p>
        )}
        <div className="price-row">
          <span className="card-prices">
            <strong data-testid="card-price">{money(price)}</strong>
            {showMrp && <>{' '}<s className="card-mrp" data-testid="card-mrp">{money(mrp)}</s></>}
            {discount > 0 && <>{' '}<span className="card-discount" data-testid="card-discount">({discount}% OFF)</span></>}
          </span>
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
