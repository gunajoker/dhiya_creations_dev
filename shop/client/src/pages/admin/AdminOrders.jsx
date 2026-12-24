import { Fragment, useEffect, useState, useCallback } from 'react';
import { api, download } from '../../lib/api.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import { CANCELLABLE, STATUS_FLOW, STATUS_LABEL, formatAddress, formatDate } from '../../lib/format.js';
import { Pagination, StatusBadge } from '../../components/Common.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import './orders-tools.css';

// Statuses an order can move to from its current one: later steps, plus "cancelled" while still allowed.
const nextOptions = (status) => {
  if (status === 'delivered' || status === 'cancelled') return [];
  const later = STATUS_FLOW.slice(STATUS_FLOW.indexOf(status) + 1);
  return CANCELLABLE.includes(status) ? [...later, 'cancelled'] : later;
};

// "Deliver Mon 4 Jan, Afternoon" from the customer's saved preference (date 'YYYY-MM-DD' + slot id).
// The Date is built from its parts so the day never shifts with the browser's time zone.
const deliveryText = (o, slots) => {
  if (!o.deliveryDate && !o.deliverySlot) return '';
  const parts = [];
  if (o.deliveryDate) {
    const [y, m, d] = o.deliveryDate.split('-').map(Number);
    parts.push(new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }));
  }
  if (o.deliverySlot) parts.push(slots.find((s) => s.id === o.deliverySlot)?.label || o.deliverySlot);
  return `Deliver ${parts.join(', ')}`;
};

export default function AdminOrders() {
  const { money, settings } = useSettings();
  const toast = useToast();
  const [data, setData] = useState({ items: [], pages: 1, total: 0 });
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const [exporting, setExporting] = useState(false);

  // The filters shared by the list and the Excel export, so the file matches what is on screen.
  const filterParams = useCallback(() => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (query) params.set('search', query);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    return params;
  }, [status, query, from, to]);

  const load = useCallback(() => {
    const params = filterParams();
    params.set('page', page);
    params.set('limit', 15);
    api(`/orders/admin/all?${params}`).then(setData).catch((e) => toast.error(e.message));
  }, [page, filterParams, toast]);

  const exportExcel = async () => {
    setExporting(true);
    try {
      await download(`/orders/admin/export?${filterParams()}`, 'orders.xlsx');
      toast.success('Orders exported');
    } catch (e) {
      toast.error(e.message);
    } finally {
      setExporting(false);
    }
  };

  useEffect(load, [load]);
  useEffect(() => {
    const t = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const change = async (o, next) => {
    if (!next) return;
    if (!window.confirm(`Change ${o.orderNumber} to "${STATUS_LABEL[next]}"?${next === 'cancelled' ? ' Stock will be returned.' : ''}`)) return;
    try {
      await api(`/orders/${o._id}/status`, { method: 'PATCH', body: { status: next } });
      toast.success(`Order ${o.orderNumber} is now ${STATUS_LABEL[next]}${next === 'cancelled' ? '. Stock was returned.' : ''}`);
    } catch (e) {
      toast.error(e.message);
    }
    load();
  };

  return (
    <div>
      <h1>Orders</h1>
      <div className="row wrap orders-filters">
        <input className="search" type="search" placeholder="Search by order number…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search orders" />
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status">
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABEL).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <label className="field">From
          <input type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} data-testid="orders-from" />
        </label>
        <label className="field">To
          <input type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} data-testid="orders-to" />
        </label>
        {(from || to) && (
          <button type="button" className="link clear-dates" onClick={() => { setFrom(''); setTo(''); setPage(1); }} data-testid="orders-clear-dates">Clear dates</button>
        )}
        <span className="spacer" />
        <button type="button" className="btn ghost" onClick={exportExcel} disabled={exporting} aria-busy={exporting} data-testid="export-orders">
          {exporting ? 'Exporting…' : 'Export Excel'}
        </button>
      </div>

      <div className="table-wrap card">
        <table>
          <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Total (COD)</th><th>Status</th><th>Update</th></tr></thead>
          <tbody>
            {data.items.map((o) => (
              <Fragment key={o._id}>
                <tr>
                  <td><button className="link" onClick={() => setOpen(open === o._id ? null : o._id)}>{open === o._id ? '▾' : '▸'} {o.orderNumber}</button></td>
                  <td>{o.user?.name}<br /><span className="muted small">{o.user?.email}</span></td>
                  <td className="small">
                    {formatDate(o.createdAt)}
                    {deliveryText(o, settings.deliverySlots ?? []) && (
                      <><br /><span className="order-delivery" data-testid="order-delivery">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></svg>
                        {deliveryText(o, settings.deliverySlots ?? [])}
                      </span></>
                    )}
                  </td>
                  <td>{money(o.total)}</td>
                  <td><StatusBadge status={o.status} /></td>
                  <td>
                    {nextOptions(o.status).length > 0 ? (
                      <select value="" onChange={(e) => change(o, e.target.value)} aria-label={`Update status of ${o.orderNumber}`}>
                        <option value="">Move to…</option>
                        {nextOptions(o.status).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                      </select>
                    ) : <span className="muted small">Final</span>}
                  </td>
                </tr>
                {open === o._id && (
                  <tr className="detail">
                    <td colSpan="6">
                      <ul className="plain">{o.items.map((i) => <li key={i.product}>{i.name} × {i.qty} - {money(i.price * i.qty)}</li>)}</ul>
                      <p className="small"><strong>Deliver to:</strong> {o.address.fullName}, {o.address.phone}<br />{formatAddress(o.address)}</p>
                      <p className="small muted">Subtotal {money(o.subtotal)} + delivery {money(o.deliveryFee)}</p>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
            {data.items.length === 0 && <tr><td colSpan="6" className="muted center">No orders found.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pages={data.pages} onChange={setPage} />
    </div>
  );
}
