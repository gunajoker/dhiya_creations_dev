import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { ProductImage, Qty } from '../components/Common.jsx';

export default function Cart() {
  const cart = useCart();
  const { user } = useAuth();
  const { settings, money } = useSettings();
  const navigate = useNavigate();
  const toast = useToast();

  if (!cart.ready) return <p className="muted center pad">Loading cart…</p>;
  if (cart.items.length === 0)
    return (
      <div className="card center pad">
        <h2>Your cart is empty</h2>
        <Link to="/" className="btn primary">Browse products</Link>
      </div>
    );

  const allOn = cart.selected.size === cart.items.length;
  const orderable = cart.selectedItems.filter((i) => i.product.stock > 0);
  const fee = Number(settings.deliveryFee) || 0;
  const removeItem = (product) => {
    cart.remove(product._id);
    toast.info(`Removed ${product.name} from cart`);
  };
  const changeQty = (product, current, q) => {
    if (q > current && q >= Math.min(99, product.stock)) toast.info(`Maximum available quantity reached for ${product.name}`);
    cart.setQty(product._id, q);
  };
  const checkout = () => {
    if (orderable.length === 0) { toast.error('Select at least one in-stock item to check out.'); return; }
    navigate(user ? '/checkout' : '/login', { state: { from: '/checkout' } });
  };

  return (
    <div className="two-col">
      <section>
        <div className="row between">
          <h1>Your cart</h1>
          <label className="check"><input type="checkbox" checked={allOn} onChange={(e) => cart.selectAll(e.target.checked)} /> Select all</label>
        </div>

        {cart.items.map(({ product, qty }) => {
          const out = product.stock <= 0;
          return (
            <div className={`card cart-row ${out ? 'dim' : ''}`} key={product._id}>
              <input type="checkbox" aria-label={`Select ${product.name}`} checked={cart.selected.has(product._id)} onChange={() => cart.toggle(product._id)} />
              <ProductImage product={product} className="thumb" />
              <div className="grow">
                <strong>{product.name}</strong>
                <div className="muted small">{money(product.price)} each</div>
                {out ? <span className="stock out">Out of stock - can't be ordered</span> : (
                  <div className="row"><Qty value={qty} max={Math.min(99, product.stock)} onChange={(q) => changeQty(product, qty, q)} />
                    {qty >= product.stock && <span className="muted small">Max available</span>}</div>
                )}
              </div>
              <div className="right">
                <strong>{money(product.price * qty)}</strong>
                <button className="link danger" onClick={() => removeItem(product)}>Remove</button>
              </div>
            </div>
          );
        })}
      </section>

      <aside className="card summary">
        <h2>Order summary</h2>
        <p className="muted small">Only ticked items are ordered. Unticked items stay in your cart.</p>
        <div className="line"><span>Items ({orderable.reduce((n, i) => n + i.qty, 0)})</span><span>{money(orderable.reduce((s, i) => s + i.product.price * i.qty, 0))}</span></div>
        <div className="line"><span>Delivery</span><span>{fee ? money(fee) : 'Free'}</span></div>
        <div className="line total"><span>Total</span><span>{money(orderable.reduce((s, i) => s + i.product.price * i.qty, 0) + (orderable.length ? fee : 0))}</span></div>
        <p className="small">💵 Pay cash on delivery</p>
        <button className="btn primary block" disabled={orderable.length === 0} onClick={checkout}>
          {user ? 'Checkout' : 'Log in to checkout'}
        </button>
      </aside>
    </div>
  );
}
