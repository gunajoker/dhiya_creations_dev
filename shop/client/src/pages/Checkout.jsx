import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useCart } from '../context/CartContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatAddress } from '../lib/format.js';
import AddressForm from '../components/AddressForm.jsx';
import './checkout-delivery.css';

// Dates are handled as local-time 'YYYY-MM-DD' strings. toISOString() would convert to UTC and can shift the day.
const pad2 = (n) => String(n).padStart(2, '0');
const toYmd = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const addDays = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; }; // noon avoids DST edge cases
// 'YYYY-MM-DD' -> "Mon, 4 Jan 2027" (built from parts so the browser timezone cannot move the day).
const humanDay = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};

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
  // Set the moment the order is saved. Clearing the cart empties 'items' below, which would otherwise bounce the
  // shopper to /cart before the move to /orders has finished.
  const placed = useRef(false);
  const [deliveryDate, setDeliveryDate] = useState(''); // '' = no preference
  const [deliverySlot, setDeliverySlot] = useState(''); // '' = no preference

  useEffect(() => {
    api('/addresses').then((list) => {
      setAddresses(list);
      setAddressId((list.find((a) => a.isDefault) || list[0])?._id || '');
      setAdding(list.length === 0);
    }).catch((e) => { setError(e.message); toast.error(e.message || 'Could not load your addresses.'); });
  }, [toast]);

  if (!cart.ready || addresses === null) return <p className="muted center pad">{error ? 'Could not load your addresses.' : 'Loading…'}</p>;

  const items = cart.selectedItems.filter((i) => i.product.stock > 0);
  if (items.length === 0) return placed.current ? null : <Navigate to="/cart" replace />;

  const subtotal = items.reduce((s, i) => s + i.product.price * i.qty, 0);
  const fee = Number(settings.deliveryFee) || 0;
  const slots = settings.deliverySlots || [];
  const minDate = toYmd(addDays(1)); // earliest: tomorrow
  const maxDate = toYmd(addDays(Number(settings.maxDeliveryDays) || 30));
  const slotLabel = slots.find((x) => x.id === deliverySlot)?.label || deliverySlot;
  const deliverSummary = [deliveryDate && humanDay(deliveryDate), deliverySlot && slotLabel].filter(Boolean).join(', ');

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
        // Delivery preferences are optional: only sent when the customer chose something.
        body: {
          items: items.map((i) => ({ productId: i.product._id, qty: i.qty })),
          addressId,
          ...(deliveryDate && { deliveryDate }),
          ...(deliverySlot && { deliverySlot }),
        },
      });
      placed.current = true;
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
          <h2>2. Delivery time</h2>
          <p className="small muted">Optional. Tell us when you would like your order to arrive.</p>
          <div className="delivery-date">
            <label htmlFor="delivery-date">Preferred delivery date</label>
            <div className="row">
              <input
                id="delivery-date"
                data-testid="delivery-date"
                type="date"
                value={deliveryDate}
                min={minDate}
                max={maxDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                aria-describedby="delivery-date-hint"
              />
              {deliveryDate && <button type="button" className="btn ghost" onClick={() => setDeliveryDate('')}>Clear</button>}
            </div>
            <span id="delivery-date-hint" className="small muted">Choose a day from {humanDay(minDate)} up to {humanDay(maxDate)}.</span>
          </div>
          <fieldset className="delivery-slots">
            <legend>Time slot</legend>
            <label className={`addr-option ${deliverySlot === '' ? 'on' : ''}`}>
              <input type="radio" name="delivery-slot" value="" data-testid="delivery-slot-none" checked={deliverySlot === ''} onChange={() => setDeliverySlot('')} />
              <span><strong>No preference</strong></span>
            </label>
            {slots.map((sl) => (
              <label key={sl.id} className={`addr-option ${deliverySlot === sl.id ? 'on' : ''}`}>
                <input type="radio" name="delivery-slot" value={sl.id} data-testid={`delivery-slot-${sl.id}`} checked={deliverySlot === sl.id} onChange={() => setDeliverySlot(sl.id)} />
                <span><strong>{sl.label}</strong></span>
              </label>
            ))}
          </fieldset>
        </div>

        <div className="card pad-sm">
          <h2>3. Payment</h2>
          <fieldset className="payment-methods">
            <legend className="sr-only">Payment method</legend>
            <label className="addr-option on"><input type="radio" name="payment" data-testid="payment-cod" checked readOnly /> <span><strong>Cash on delivery</strong><br /><span className="small muted">Pay in cash when your order arrives.</span></span></label>
          </fieldset>
        </div>
      </section>

      <aside className="card summary">
        <h2>Your order</h2>
        {items.map((i) => (
          <div className="line" key={i.product._id}><span>{i.product.name} × {i.qty}</span><span>{money(i.product.price * i.qty)}</span></div>
        ))}
        <div className="line"><span>Delivery</span><span>{fee ? money(fee) : 'Free'}</span></div>
        {deliverSummary && <div className="line delivery-line"><span>Deliver</span><span data-testid="delivery-summary">{deliverSummary}</span></div>}
        <div className="line total"><span>Total to pay</span><span>{money(subtotal + fee)}</span></div>
        <button className="btn primary block" data-testid="place-order" disabled={busy || !addressId || adding} onClick={place}>{busy ? 'Placing order…' : 'Place order (Cash on delivery)'}</button>
        <Link to="/cart" className="center small">← Back to cart</Link>
      </aside>
    </div>
  );
}
