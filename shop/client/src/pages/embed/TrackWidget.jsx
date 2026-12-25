import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, getToken } from '../../lib/api.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import { formatDate } from '../../lib/format.js';
import { useFrameHeight, useReportHeight } from './frameHeight.js';
import './embed.css';

// 'YYYY-MM-DD' -> "Mon, 4 Jan 2027"; built from parts so the browser timezone cannot move the day.
const humanDay = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};

const stepState = (s) => (s.current ? 'Current' : s.done ? 'Done' : 'Pending');
const stepClass = (s) => (s.done || s.current ? `done${s.current ? ' current' : ''}` : 'pending');

// The order tracker shown INSIDE the tracking iframe (/embed/track). The order number lives in the frame's own
// address (?order=ORD-...), so the page around it only has to point the frame at a new address.
export default function TrackWidget() {
  const { settings, money } = useSettings();
  const [params, setParams] = useSearchParams();
  const order = (params.get('order') || '').trim();
  const [text, setText] = useState(order);
  const [attempt, setAttempt] = useState(0); // pressing Track again with the same number searches again
  const [loggedOut, setLoggedOut] = useState(!getToken());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const rootRef = useRef(null);
  const partnerRef = useRef(null);
  const partnerHeight = useFrameHeight(partnerRef, 260);
  useReportHeight(rootRef);

  useEffect(() => { setText(order); }, [order]);

  useEffect(() => {
    if (!order) { setResult(null); setError(''); return undefined; }
    if (!getToken()) { setLoggedOut(true); return undefined; }
    let current = true;
    setLoading(true);
    setError('');
    api(`/orders/track/${encodeURIComponent(order)}`, { quiet: true })
      .then((d) => { if (current) { setResult(d); setLoggedOut(false); } })
      .catch((e) => {
        if (!current) return;
        setResult(null);
        if (e.status === 401) setLoggedOut(true); else setError(e.message);
      })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [order, attempt]);

  const submit = (e) => {
    e.preventDefault();
    const next = text.trim();
    if (!next) { setParams({}, { replace: true }); return; }
    if (next === order) setAttempt((n) => n + 1);
    else setParams({ order: next }, { replace: true }); // replace: the Back button of the outer page is left alone
  };

  const slot = result?.deliverySlot && (settings.deliverySlots?.find((x) => x.id === result.deliverySlot)?.label || result.deliverySlot);
  const delivery = result && [result.deliveryDate && humanDay(result.deliveryDate), slot].filter(Boolean).join(' - ');

  return (
    <div className="embed" data-testid="track-widget" ref={rootRef}>
      {loggedOut ? <p id="track-login" role="status">Please log in to track an order.</p> : <>
      <form id="track-form" onSubmit={submit}>
        <label>Order number
          <input id="track-order" name="order" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. ORD-…" autoComplete="off" />
        </label>
        <button type="submit" id="track-submit" className="btn primary" disabled={loading}>Track</button>
      </form>

      {error && <p id="track-error" className="error" role="alert">{error}</p>}

      {result && (
        <section id="track-result" data-order={result.orderNumber} data-status={result.status} aria-labelledby="track-result-title">
          <h2 id="track-result-title">Order {result.orderNumber}</h2>
          <p id="track-summary">
            <span className={`badge ${result.status}`}>{result.statusLabel}</span>{' '}
            <span id="track-items">{result.itemCount} {result.itemCount === 1 ? 'item' : 'items'}</span>{' · '}
            <span id="track-total">{money(result.total)}</span>
            {delivery && <>{' · '}<span id="track-delivery">Delivery: {delivery}</span></>}
          </p>
          {result.cancelled && (
            <p id="track-cancelled" role="status">This order was cancelled{result.cancelledAt ? ` on ${formatDate(result.cancelledAt)}` : ''}</p>
          )}
          <table id="track-steps" data-testid="track-steps">
            <caption>Delivery progress</caption>
            <thead>
              <tr><th scope="col">Step</th><th scope="col">Stage</th><th scope="col">Date</th><th scope="col">State</th></tr>
            </thead>
            <tbody>
              {(result.steps || []).map((s, i) => (
                <tr key={s.status} data-step={s.status} className={stepClass(s)} aria-current={s.current ? 'step' : undefined}>
                  <td>{i + 1}</td>
                  <th scope="row">{s.label}</th>
                  <td>{s.at ? <time dateTime={s.at}>{formatDate(s.at)}</time> : '-'}</td>
                  <td>{stepState(s)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <iframe
            key={result.orderNumber}
            ref={partnerRef}
            id="partner-frame"
            name="partner-frame"
            data-testid="partner-frame"
            title="Delivery partner"
            className="embed-frame"
            style={{ height: partnerHeight }}
            src={`/embed/partner?order=${encodeURIComponent(result.orderNumber)}`}
          />
        </section>
      )}
      </>}
    </div>
  );
}
