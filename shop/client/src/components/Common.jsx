import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { imageSrc } from '../lib/api.js';
import { STATUS_LABEL } from '../lib/format.js';

// Gate for pages that need a login (and optionally the admin role).
export function Protected({ children, admin = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="muted center pad">Loading…</p>;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

export function ProductImage({ product, className = '' }) {
  const src = imageSrc(product.image);
  return src ? (
    <img className={`pimg ${className}`} src={src} alt={product.name} loading="lazy" />
  ) : (
    <div className={`pimg placeholder ${className}`} aria-label={product.name}>{product.name?.[0]?.toUpperCase()}</div>
  );
}

export const StatusBadge = ({ status }) => <span className={`badge ${status}`}>{STATUS_LABEL[status] || status}</span>;

// Page numbers to show: always first and last, the current page with one neighbour each side,
// and "…" where pages are skipped. Example for page 6 of 20: 1 … 5 6 7 … 20
function pageItems(page, pages) {
  const keep = new Set([1, pages, page - 1, page, page + 1]);
  if (page <= 3) { keep.add(2); keep.add(3); keep.add(4); }
  if (page >= pages - 2) { keep.add(pages - 1); keep.add(pages - 2); keep.add(pages - 3); }
  const nums = [...keep].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out = [];
  nums.forEach((n, i) => {
    if (i > 0 && n - nums[i - 1] > 1) out.push(`gap-${n}`);
    out.push(n);
  });
  return out;
}

export function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label="Pagination">
      <button type="button" className="pager-btn pager-arrow" disabled={page <= 1} onClick={() => onChange(page - 1)}>‹ Prev</button>
      {pageItems(page, pages).map((it) =>
        typeof it === 'string' ? (
          <span key={it} className="pager-gap" aria-hidden="true">…</span>
        ) : (
          <button
            type="button"
            key={it}
            className={`pager-btn${it === page ? ' active' : ''}`}
            aria-label={`Page ${it}`}
            aria-current={it === page ? 'page' : undefined}
            onClick={() => it !== page && onChange(it)}
          >{it}</button>
        ))}
      <button type="button" className="pager-btn pager-arrow" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next ›</button>
    </nav>
  );
}

export function Qty({ value, max = 99, onChange }) {
  return (
    <div className="qty">
      <button type="button" aria-label="Decrease quantity" onClick={() => onChange(value - 1)} disabled={value <= 1}>−</button>
      <span>{value}</span>
      <button type="button" aria-label="Increase quantity" onClick={() => onChange(value + 1)} disabled={value >= max}>+</button>
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="btn ghost" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const ErrorMsg = ({ children }) => (children ? <p className="error" role="alert">{children}</p> : null);
