import { Fragment, useEffect, useState, useCallback } from 'react';
import { api } from '../../lib/api.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import { CANCELLABLE, STATUS_FLOW, STATUS_LABEL, formatAddress, formatDate } from '../../lib/format.js';
import { Pagination, StatusBadge } from '../../components/Common.jsx';
import { useToast } from '../../context/ToastContext.jsx';

// Statuses an order can move to from its current one: later steps, plus "cancelled" while still allowed.
const nextOptions = (status) => {
  if (status === 'delivered' || status === 'cancelled') return [];
  const later = STATUS_FLOW.slice(STATUS_FLOW.indexOf(status) + 1);
  return CANCELLABLE.includes(status) ? [...later, 'cancelled'] : later;
};

export default function AdminOrders() {
  const { money } = useSettings();
  const toast = useToast();
  const [data, setData] = useState({ items: [], pages: 1, total: 0 });
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);

  const load = useCallback(() => {
    const params = new URLSearchParams({ page, limit: 15 });
    if (status) params.set('status', status);
    if (query) params.set('search', query);
    api(`/orders/admin/all?${params}`).then(setData).catch((e) => toast.error(e.message));
  }, [page, status, query, toast]);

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
      <div className="row wrap">
        <input className="search" type="search" placeholder="Search by order number…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search orders" />
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status">
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABEL).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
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
                  <td className="small">{formatDate(o.createdAt)}</td>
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
