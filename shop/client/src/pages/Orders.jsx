import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useSettings } from '../context/SettingsContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatAddress, formatDate } from '../lib/format.js';
import { ErrorMsg, ProductImage, StatusBadge } from '../components/Common.jsx';

export default function Orders() {
  const { money } = useSettings();
  const location = useLocation();
  const toast = useToast();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { api('/orders/mine').then(setOrders).catch((e) => setError(e.message)); }, []);

  const cancel = async (o) => {
    if (!window.confirm(`Cancel order ${o.orderNumber}?`)) return;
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
        <article className="card order" key={o._id}>
          <div className="row between wrap">
            <div><strong>{o.orderNumber}</strong> <span className="muted small">· {formatDate(o.createdAt)}</span></div>
            <StatusBadge status={o.status} />
          </div>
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
          {o.canCancel && <div><button className="btn danger" onClick={() => cancel(o)}>Cancel order</button></div>}
          {!o.canCancel && o.status === 'out_for_delivery' && <p className="small muted">Out for delivery - it can no longer be cancelled.</p>}
        </article>
      ))}
    </div>
  );
}
