import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useCart } from '../context/CartContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatAddress } from '../lib/format.js';
import AddressForm from '../components/AddressForm.jsx';

export default function Checkout() {
  const cart = useCart();
  const { settings, money } = useSettings();
  const navigate = useNavigate();
  const toast = useToast();
  const [addresses, setAddresses] = useState(null);
  const [addressId, setAddressId] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/addresses').then((list) => {
      setAddresses(list);
      setAddressId((list.find((a) => a.isDefault) || list[0])?._id || '');
      setAdding(list.length === 0);
    }).catch((e) => { setError(e.message); toast.error(e.message || 'Could not load your addresses.'); });
  }, [toast]);

  if (!cart.ready || addresses === null) return <p className="muted center pad">{error ? 'Could not load your addresses.' : 'Loading…'}</p>;

  const items = cart.selectedItems.filter((i) => i.product.stock > 0);
  if (items.length === 0) return <Navigate to="/cart" replace />;

  const subtotal = items.reduce((s, i) => s + i.product.price * i.qty, 0);
  const fee = Number(settings.deliveryFee) || 0;

  const saveAddress = async (values) => {
    const list = await api('/addresses', { method: 'POST', body: values });
    setAddresses(list);
    setAddressId(list[list.length - 1]._id);
    setAdding(false);
    toast.success('Address saved');
  };

  const place = async () => {
    setBusy(true);
    try {
      const order = await api('/orders', {
        method: 'POST',
        body: { items: items.map((i) => ({ productId: i.product._id, qty: i.qty })), addressId },
      });
      cart.removeOrdered(items.map((i) => i.product._id));
      toast.success(`Order ${order.orderNumber} placed. Pay cash on delivery.`);
      navigate('/orders', { replace: true, state: { placed: order.orderNumber } });
    } catch (e) {
      toast.error(e.message || 'Could not place your order.');
      setBusy(false);
    }
  };

  return (
    <div className="two-col">
      <section>
        <h1>Checkout</h1>

        <div className="card pad-sm">
          <h2>1. Delivery address</h2>
          {addresses.map((a) => (
            <label key={a._id} className={`addr-option ${addressId === a._id && !adding ? 'on' : ''}`}>
              <input type="radio" name="addr" checked={addressId === a._id && !adding} onChange={() => { setAddressId(a._id); setAdding(false); }} />
              <span>
                <strong>{a.fullName}</strong> <span className="muted">({a.label}) · {a.phone}</span><br />
                <span className="small">{formatAddress(a)}</span>
              </span>
            </label>
          ))}
          {adding ? (
            <div className="pad-sm">
              <h3>New address</h3>
              <AddressForm submitLabel="Save and use this address" onSubmit={saveAddress} onCancel={addresses.length ? () => setAdding(false) : undefined} />
            </div>
          ) : (
            <button className="btn ghost" onClick={() => setAdding(true)}>+ Add a new address</button>
          )}
        </div>

        <div className="card pad-sm">
          <h2>2. Payment</h2>
          <label className="addr-option on"><input type="radio" checked readOnly /> <span><strong>Cash on delivery</strong><br /><span className="small muted">Pay in cash when your order arrives.</span></span></label>
        </div>
      </section>

      <aside className="card summary">
        <h2>Your order</h2>
        {items.map((i) => (
          <div className="line" key={i.product._id}><span>{i.product.name} × {i.qty}</span><span>{money(i.product.price * i.qty)}</span></div>
        ))}
        <div className="line"><span>Delivery</span><span>{fee ? money(fee) : 'Free'}</span></div>
        <div className="line total"><span>Total to pay</span><span>{money(subtotal + fee)}</span></div>
        <button className="btn primary block" disabled={busy || !addressId || adding} onClick={place}>{busy ? 'Placing order…' : 'Place order (Cash on delivery)'}</button>
        <Link to="/cart" className="center small">← Back to cart</Link>
      </aside>
    </div>
  );
}
