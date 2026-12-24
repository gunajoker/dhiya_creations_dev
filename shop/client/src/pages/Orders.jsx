import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useSettings } from '../context/SettingsContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatAddress, formatDate } from '../lib/format.js';
import { ErrorMsg, ProductImage, StatusBadge } from '../components/Common.jsx';

// 'YYYY-MM-DD' -> "Mon, 4 Jan 2027"; built from parts so the browser timezone cannot move the day.
const humanDay = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};

export default function Orders() {
  const { settings, money } = useSettings();
  const location = useLocation();
  const toast = useToast();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { api('/orders/mine').then(setOrders).catch((e) => setError(e.message)); }, []);

  const cancel = async (o) => {
    if (!window.confirm(`Cancel order ${o.orderNumber}? This cannot be undone.`)) return;
    try {
      const updated = await api(`/orders/${o._id}/cancel`, { method: 'POST' });
      setOrders((list) => list.map((x) => (x._id === o._id ? updated : x)));
      toast.success(`Order ${o.orderNumber} cancelled`);
    } catch (e) {
      toast.error(e.message || `Could not cancel order ${o.orderNumber}`);
      api('/orders/mine').then(setOrders).catch(() => {}); // status may have changed meanwhile
    }
  };

  return (
    <div>
      <h1>My orders</h1>
      {location.state?.placed && (
        <p className="notice" role="status">✅ Order <strong>{location.state.placed}</strong> placed! Pay cash when it arrives.</p>
      )}
      <ErrorMsg>{error}</ErrorMsg>
      {orders === null && !error && <p className="muted center pad">Loading…</p>}
      {orders?.length === 0 && <div className="card center pad"><p>You haven't ordered anything yet.</p><Link to="/" className="btn primary">Start shopping</Link></div>}

      {orders?.map((o) => (
        <article className="card order" key={o._id} data-testid="order-card">
          <div className="row between wrap">
            <div><strong>{o.orderNumber}</strong> <span className="muted small">· {formatDate(o.createdAt)}</span></div>
            <StatusBadge status={o.status} />
          </div>
          {(o.deliveryDate || o.deliverySlot) && (
            <p className="small muted">Delivery: {[o.deliveryDate && humanDay(o.deliveryDate), o.deliverySlot && (settings.deliverySlots?.find((x) => x.id === o.deliverySlot)?.label || o.deliverySlot)].filter(Boolean).join(' - ')}</p>
          )}
          {o.items.map((i) => (
            <div className="order-item" key={i.product}>
              <ProductImage product={i} className="thumb sm" />
              <span className="grow">{i.name} <span className="muted">× {i.qty}</span></span>
              <span>{money(i.price * i.qty)}</span>
            </div>
          ))}
          <div className="row between wrap">
            <span className="small muted">Deliver to: {o.address.fullName}, {formatAddress(o.address)}</span>
            <span><span className="muted small">Pay on delivery </span><strong>{money(o.total)}</strong></span>
          </div>
          <div className="row wrap">
            {/* Opens the printable invoice in a new tab so the orders list stays put */}
            <Link to={`/orders/${o._id}/invoice`} target="_blank" rel="noopener" className="btn ghost" data-testid="invoice-link" aria-label={`Invoice for order ${o.orderNumber}`}>Invoice</Link>
            {o.canCancel && <button className="btn danger" data-testid="cancel-order" onClick={() => cancel(o)}>Cancel order</button>}
          </div>
          {!o.canCancel && o.status === 'out_for_delivery' && <p className="small muted">Out for delivery - it can no longer be cancelled.</p>}
        </article>
      ))}
    </div>
  );
}
