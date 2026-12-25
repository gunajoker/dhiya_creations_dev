import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, getToken } from '../../lib/api.js';
import { formatDate } from '../../lib/format.js';
import { useReportHeight } from './frameHeight.js';
import './embed.css';

async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    // Clipboard API not allowed here (old browser, frame without permission): fall back to a hidden text box.
    const box = document.createElement('textarea');
    box.value = value;
    box.style.position = 'fixed';
    box.style.opacity = '0';
    document.body.appendChild(box);
    box.select();
    document.execCommand('copy');
    box.remove();
  }
}

// The delivery partner's panel, shown in the NESTED iframe inside the order tracker (/embed/partner?order=ORD-...).
export default function PartnerWidget() {
  const [params] = useSearchParams();
  const order = (params.get('order') || '').trim();
  const [loggedOut, setLoggedOut] = useState(!getToken());
  const [error, setError] = useState('');
  const [partner, setPartner] = useState(null);
  const [copied, setCopied] = useState(false);
  const rootRef = useRef(null);
  useReportHeight(rootRef);

  useEffect(() => {
    if (!order || !getToken()) return undefined;
    let current = true;
    setError('');
    api(`/orders/track/${encodeURIComponent(order)}`, { quiet: true })
      .then((d) => { if (current) setPartner(d.partner || null); })
      .catch((e) => {
        if (!current) return;
        setPartner(null);
        if (e.status === 401) setLoggedOut(true); else setError(e.message);
      });
    return () => { current = false; };
  }, [order]);

  useEffect(() => {
    if (!copied) return undefined;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    await copyText(partner.trackingId);
    setCopied(true);
  };

  let body = null;
  if (loggedOut) body = <p id="partner-login" role="status">Please log in to track an order.</p>;
  else if (!order) body = <p id="partner-error" className="error" role="alert">No order number given</p>;
  else if (error) body = <p id="partner-error" className="error" role="alert">{error}</p>;
  else if (!partner) body = <p className="muted">Loading…</p>;
  else {
    body = (
      <>
        <h2 id="partner-name">{partner.name}</h2>
        <p>Tracking ID: <strong id="partner-tracking-id">{partner.trackingId}</strong></p>
        {partner.phone && <p>Phone: <a id="partner-phone" href={`tel:${partner.phone.replace(/[^\d+]/g, '')}`}>{partner.phone}</a></p>}
        <p className="partner-actions">
          <button type="button" id="copy-tracking" className="btn ghost" onClick={copy}>Copy tracking ID</button>
          <span id="copy-status" role="status">{copied ? 'Copied' : ''}</span>
        </p>
        <table id="partner-events" data-testid="partner-events">
          <caption>Shipment events</caption>
          <thead>
            <tr><th scope="col">#</th><th scope="col">Event</th><th scope="col">Date and time</th></tr>
          </thead>
          <tbody>
            {(partner.events || []).map((ev, i) => (
              <tr key={`${ev.event}-${i}`}>
                <td>{i + 1}</td>
                <td>{ev.event}</td>
                <td>{ev.at ? <time dateTime={ev.at}>{formatDate(ev.at)}</time> : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </>
    );
  }

  return <div className="embed" data-testid="partner-widget" data-order={order || undefined} ref={rootRef}>{body}</div>;
}
