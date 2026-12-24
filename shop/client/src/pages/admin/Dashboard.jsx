import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function Dashboard() {
  const { money } = useSettings();
  const toast = useToast();
  const [s, setS] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api('/admin/stats').then(setS).catch((e) => { setFailed(true); toast.error(e.message); });
  }, [toast]);

  if (failed) return <p className="muted">Dashboard stats are unavailable right now.</p>;
  if (!s) return <p className="muted">Loading…</p>;

  const tiles = [
    ['New orders', s.newOrders, '/admin/orders'],
    ['Total orders', s.orders, '/admin/orders'],
    ['Products', s.products, '/admin/products'],
    ['Customers', s.customers, null],
    ['Cash collected (delivered)', money(s.revenue), null],
  ];

  return (
    <div>
      <h1>Dashboard</h1>
      <div className="grid tiles">
        {tiles.map(([label, value, to]) => {
          const body = <><span className="muted small">{label}</span><strong className="big">{value}</strong></>;
          return to ? <Link to={to} className="card tile" key={label}>{body}</Link> : <div className="card tile" key={label}>{body}</div>;
        })}
      </div>
      <div className="card pad-sm">
        <h2>Low stock (5 or fewer)</h2>
        {s.lowStock.length === 0 ? <p className="muted">All products are well stocked.</p> : (
          <ul className="plain">{s.lowStock.map((p) => <li key={p._id}>{p.name} - <strong className={p.stock === 0 ? 'text-danger' : ''}>{p.stock} left</strong></li>)}</ul>
        )}
      </div>
    </div>
  );
}
