import { Link } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import './contact.css';

// Small stroke icons, decorative only (the text next to them carries the meaning).
const Icon = ({ children }) => (
  <span className="icon" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" focusable="false">{children}</svg>
  </span>
);
const PinIcon = () => <Icon><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></Icon>;
const PhoneIcon = () => <Icon><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" /></Icon>;
const MailIcon = () => <Icon><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></Icon>;
const ClockIcon = () => <Icon><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></Icon>;

export default function Contact() {
  const { settings } = useSettings();
  const { isAdmin } = useAuth();

  // SettingsContext starts with a fallback object that has no contact fields; the server always
  // sends all of them ('' when unset) once the real settings arrive. So `undefined` means "not
  // loaded yet" and we show a loading line instead of flashing the "nothing configured" empty state.
  const loaded = settings.contactPhone !== undefined;
  const { storeName, supportText, contactPhone, contactEmail, storeAddress, openingHours, mapEmbedUrl } = settings;
  const mapUrl = mapEmbedUrl && mapEmbedUrl.startsWith('https://') ? mapEmbedUrl : ''; // only ever embed https maps
  const hasAny = !!(contactPhone || contactEmail || storeAddress || openingHours || mapUrl);

  return (
    <div className="contact-page" data-testid="contact-page">
      <h1>Contact us</h1>

      {!loaded ? (
        <p className="muted" role="status">Loading…</p>
      ) : (
        <>
          {supportText && <p className="intro muted">{supportText}</p>}

          {!hasAny ? (
            <div className="card contact-empty" data-testid="contact-empty">
              <p>The store hasn't added contact details yet.</p>
              {isAdmin && <p><Link to="/admin/settings">Add them in Store settings</Link></p>}
            </div>
          ) : (
            <section className="card contact-card" aria-label="Visit us">
              <ul className="contact-list">
                {storeAddress && (
                  <li data-testid="contact-address"><PinIcon /><div><span className="label">Address</span><span className="value">{storeAddress}</span></div></li>
                )}
                {contactPhone && (
                  <li data-testid="contact-phone"><PhoneIcon /><div><span className="label">Phone</span><a className="value" href={`tel:${contactPhone.replace(/[^\d+]/g, '')}`}>{contactPhone}</a></div></li>
                )}
                {contactEmail && (
                  <li data-testid="contact-email"><MailIcon /><div><span className="label">Email</span><a className="value" href={`mailto:${contactEmail}`}>{contactEmail}</a></div></li>
                )}
                {openingHours && (
                  <li data-testid="contact-hours"><ClockIcon /><div><span className="label">Opening hours</span><span className="value">{openingHours}</span></div></li>
                )}
              </ul>

              {(mapUrl || storeAddress) && (
                <div className="contact-map">
                  {mapUrl && (
                    <iframe
                      title={`Map showing ${storeName}`}
                      src={mapUrl}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      sandbox="allow-scripts allow-same-origin allow-popups"
                      data-testid="contact-map"
                    />
                  )}
                  {storeAddress && (
                    <a
                      className="maps-link"
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(storeAddress)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="contact-maps-link"
                    >Open in Google Maps</a>
                  )}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
