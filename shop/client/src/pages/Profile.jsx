import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { STATUS_FLOW, STATUS_LABEL } from '../lib/format.js';
import { ErrorMsg, StatusBadge } from '../components/Common.jsx';
import TrackFrame from '../components/TrackFrame.jsx';
import './profile.css';

const STATUS_ORDER = [...STATUS_FLOW, 'cancelled'];
const day = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const quantity = (o) => o.items.reduce((sum, i) => sum + i.qty, 0);

// What each sortable column is compared by.
const SORT_VALUE = {
  order: (o) => o.orderNumber,
  date: (o) => new Date(o.createdAt).getTime(),
  items: quantity,
  total: (o) => o.total,
  status: (o) => STATUS_ORDER.indexOf(o.status),
};
const COLUMNS = [
  { id: 'order', label: 'Order no.' },
  { id: 'date', label: 'Date' },
  { id: 'items', label: 'Items' },
  { id: 'total', label: 'Total' },
  { id: 'status', label: 'Status' },
];

// My profile: change name / email / password, see every order in one table, and track an order in the frame below.
export default function Profile() {
  const { settings } = useSettings();
  const trackingOn = settings.showOrderTracking !== false; // not loaded yet counts as on
  const [track, setTrack] = useState({ order: '', request: 0 });

  return (
    <div data-testid="profile-page">
      <h1>My profile</h1>
      <div className="profile-grid">
        <DetailsForm />
        <PasswordForm />
      </div>
      <OrderHistory trackingOn={trackingOn} onTrack={(order) => setTrack((t) => ({ order, request: t.request + 1 }))} />
      {trackingOn && (
        <section id="track-section" className="card pad-sm" aria-labelledby="track-title">
          <h2 id="track-title">Track your order</h2>
          <TrackFrame order={track.order} request={track.request} />
        </section>
      )}
    </div>
  );
}

function DetailsForm() {
  const { user, applyAuth } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const d = await api('/auth/me', { method: 'PUT', body: { name: name.trim(), email: email.trim() } });
      applyAuth(d); // new user + fresh token: the navbar greeting changes at once
      setName(d.user.name);
      setEmail(d.user.email);
      toast.success('Profile updated');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card pad-sm" aria-labelledby="profile-details-title">
      <h2 id="profile-details-title">Your details</h2>
      <form noValidate id="profile-form" data-testid="profile-form" aria-label="Profile details" className="form" onSubmit={submit}>
        <label>Name
          <input id="profile-name" name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" />
        </label>
        <label>Email
          <input id="profile-email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </label>
        <button type="submit" className="btn primary" disabled={busy}>Save details</button>
      </form>
      <ErrorMsg>{error}</ErrorMsg>
    </section>
  );
}

function PasswordForm() {
  const toast = useToast();
  const empty = { currentPassword: '', newPassword: '', confirm: '' };
  const [v, setV] = useState(empty);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (v.newPassword !== v.confirm) { setError('Passwords do not match'); return; }
    setBusy(true);
    try {
      await api('/auth/password', { method: 'PUT', body: { currentPassword: v.currentPassword, newPassword: v.newPassword } });
      setV(empty);
      toast.success('Password changed');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card pad-sm" aria-labelledby="password-title">
      <h2 id="password-title">Password</h2>
      <form id="password-form" data-testid="password-form" aria-label="Change password" className="form" onSubmit={submit}>
        <label>Current password
          <input id="current-password" name="currentPassword" type="password" value={v.currentPassword} onChange={set('currentPassword')} autoComplete="current-password" />
        </label>
        <label>New password
          <input id="new-password" name="newPassword" type="password" value={v.newPassword} onChange={set('newPassword')} autoComplete="new-password" />
        </label>
        <label>Confirm new password
          <input id="confirm-password" name="confirmPassword" type="password" value={v.confirm} onChange={set('confirm')} autoComplete="new-password" />
        </label>
        <button type="submit" className="btn primary" disabled={busy}>Change password</button>
      </form>
      <ErrorMsg>{error}</ErrorMsg>
    </section>
  );
}

function OrderHistory({ trackingOn, onTrack }) {
  const { money } = useSettings();
  const toast = useToast();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState({ col: 'date', dir: 'descending' });

  useEffect(() => { api('/orders/mine').then(setOrders).catch((e) => setError(e.message)); }, []);

  const rows = useMemo(() => {
    const value = SORT_VALUE[sort.col];
    const sign = sort.dir === 'ascending' ? 1 : -1;
    return (orders || [])
      .filter((o) => !status || o.status === status)
      .sort((a, b) => {
        const x = value(a);
        const y = value(b);
        const cmp = typeof x === 'string' ? x.localeCompare(y, undefined, { numeric: true }) : x - y;
        return (cmp || new Date(a.createdAt) - new Date(b.createdAt)) * sign; // same value: by date
      });
  }, [orders, status, sort]);

  // Same column again flips the direction; a new column starts ascending.
  const sortBy = (col) => setSort((s) => ({ col, dir: s.col === col && s.dir === 'ascending' ? 'descending' : 'ascending' }));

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

  const sum = rows.reduce((total, o) => total + (o.status === 'cancelled' ? 0 : o.total), 0);

  return (
    <section id="order-history-section" className="card pad-sm" aria-labelledby="order-history-title">
      <h2 id="order-history-title">Order history</h2>
      <label className="history-filter">Status
          <select id="history-status" data-testid="history-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
      </label>
      <ErrorMsg>{error}</ErrorMsg>
      {orders === null && !error && <p className="muted center pad">Loading…</p>}
      {orders !== null && (
          <table id="order-history" data-testid="order-history" className="history-table">
            <caption>Your orders, newest first</caption>
            <thead>
              <tr>
                {COLUMNS.map((c) => (
                  <th key={c.id} scope="col" data-col={c.id} aria-sort={sort.col === c.id ? sort.dir : undefined}>
                    <button type="button" onClick={() => sortBy(c.id)}>{c.label}</button>
                  </th>
                ))}
                <th scope="col" data-col="actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr className="empty"><td colSpan={6}>{orders.length === 0 ? "You haven't ordered anything yet." : 'No orders with this status.'}</td></tr>
              )}
              {rows.map((o) => (
                <tr key={o._id} data-order={o.orderNumber} data-status={o.status}>
                  <th scope="row" className="col-order">{o.orderNumber}</th>
                  <td className="col-date"><time dateTime={new Date(o.createdAt).toISOString()}>{day(o.createdAt)}</time></td>
                  <td className="col-items" title={o.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}>{quantity(o)}</td>
                  <td className="col-total">{money(o.total)}</td>
                  <td className="col-status"><StatusBadge status={o.status} /></td>
                  <td className="col-actions">
                    {trackingOn && <button type="button" className="btn ghost" data-action="track" onClick={() => onTrack(o.orderNumber)}>Track</button>}
                    <Link className="btn ghost" data-action="invoice" target="_blank" rel="noopener" to={`/orders/${o._id}/invoice`}>Invoice</Link>
                    {o.canCancel && <button type="button" className="btn ghost danger" data-action="cancel" onClick={() => cancel(o)}>Cancel</button>}
                  </td>
                </tr>
              ))}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr>
                  <th scope="row" colSpan={3}>Total ({rows.length} {rows.length === 1 ? 'order' : 'orders'})</th>
                  <td className="col-total">{money(sum)}</td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            )}
          </table>
      )}
    </section>
  );
}
