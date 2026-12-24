import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, imageSrc } from '../lib/api.js';
import { useSettings } from '../context/SettingsContext.jsx';
import { formatDate, STATUS_LABEL } from '../lib/format.js';
import './invoice.css';

// 'YYYY-MM-DD' -> "Mon, 4 Jan 2027"; built from parts so the browser timezone cannot move the day.
const humanDay = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};

// Printable invoice for one order. Opens in its own tab from the Orders page.
export default function Invoice() {
  const { id } = useParams();
  const { settings, money } = useSettings();
  const [order, setOrder] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setOrder(null);
    setFailed(false);
    api(`/orders/${id}`).then(setOrder).catch(() => setFailed(true));
  }, [id]);

  if (failed) {
    return (
      <div className="card center pad" role="alert">
        <h1>Order not found</h1>
        <p className="muted">We could not find this order, or it belongs to another account.</p>
        <Link to="/orders" className="btn primary">Back to my orders</Link>
      </div>
    );
  }
  if (!order) return <p className="muted center pad">Loading…</p>;

  const a = order.address;
  const slotLabel = settings.deliverySlots?.find((x) => x.id === order.deliverySlot)?.label || order.deliverySlot;
  const logo = imageSrc(settings.logoUrl);
  const cityLine = `${a.city}, ${a.state} ${a.postalCode}`;

  return (
    <article className="invoice card" data-testid="invoice" aria-labelledby="invoice-title">
      <header className="invoice-head">
        <div className="invoice-brand">
          {logo && <img src={logo} alt={`${settings.storeName} logo`} className="invoice-logo" />}
          <div>
            <strong className="invoice-store">{settings.storeName}</strong>
            {settings.storeAddress && <div className="small muted invoice-pre">{settings.storeAddress}</div>}
            {settings.contactPhone && <div className="small muted">Phone: {settings.contactPhone}</div>}
            {settings.contactEmail && <div className="small muted">Email: {settings.contactEmail}</div>}
          </div>
        </div>
        <div className="invoice-title">
          <h1 id="invoice-title">Invoice</h1>
          <dl className="invoice-meta">
            <dt>Order number</dt><dd>{order.orderNumber}</dd>
            <dt>Order date</dt><dd>{formatDate(order.createdAt)}</dd>
            <dt>Status</dt><dd>{STATUS_LABEL[order.status] || order.status}</dd>
          </dl>
        </div>
      </header>

      <section className="invoice-parties" aria-label="Billing and shipping">
        <div>
          <h2>Bill to / Ship to</h2>
          <address>
            <strong>{a.fullName}</strong><br />
            {a.line1}<br />
            {a.line2 && <>{a.line2}<br /></>}
            {cityLine}<br />
            {a.country}<br />
            Phone: {a.phone}
          </address>
        </div>
        <div>
          <h2>Payment and delivery</h2>
          <p>Cash on delivery - pay when delivered</p>
          {order.deliveryDate && <p>Delivery date: {humanDay(order.deliveryDate)}</p>}
          {order.deliverySlot && <p>Time slot: {slotLabel}</p>}
        </div>
      </section>

      <table className="invoice-table">
        <caption className="sr-only">Items in this order</caption>
        <thead>
          <tr><th scope="col">Item</th><th scope="col" className="num">Qty</th><th scope="col" className="num">Unit price</th><th scope="col" className="num">Line total</th></tr>
        </thead>
        <tbody>
          {order.items.map((i, idx) => (
            <tr key={`${i.name}-${idx}`}>
              <td>{i.name}</td>
              <td className="num">{i.qty}</td>
              <td className="num">{money(i.price)}</td>
              <td className="num">{money(i.price * i.qty)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="invoice-totals">
        <dt>Subtotal</dt><dd>{money(order.subtotal)}</dd>
        <dt>Delivery</dt><dd>{order.deliveryFee ? money(order.deliveryFee) : 'Free'}</dd>
        <dt className="grand">Total</dt><dd className="grand" data-testid="invoice-total">{money(order.total)}</dd>
      </dl>

      <p className="small muted center invoice-thanks">Thank you for shopping with {settings.storeName}.</p>

      <div className="invoice-actions">
        <button type="button" className="btn primary" data-testid="print-invoice" onClick={() => window.print()}>Print / Save as PDF</button>
        <Link to="/orders" className="btn ghost">Back to my orders</Link>
      </div>
    </article>
  );
}
