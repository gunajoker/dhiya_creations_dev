import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import './orders-tools.css'; // also holds the "Contact & location" group styles

// Branding and basics, saved in the database - change the look of the store without touching code.
export default function StoreSettings() {
  const { settings } = useSettings();
  // The form copies the settings once when it opens. Opened straight from a bookmark, the page can render before the
  // settings have arrived (the app starts with placeholder values); saving then would overwrite the real store name and
  // colours. The server always sends the contact fields, the placeholder never does - so that tells us they are loaded.
  if (settings.contactPhone === undefined) return <p className="muted center pad">Loading…</p>;
  return <SettingsForm />;
}

function SettingsForm() {
  const { settings, setSettings } = useSettings();
  const toast = useToast();
  const [v, setV] = useState({ ...settings });
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  // Contact fields may be missing on the first render (settings still loading), so default them to ''.
  const text = (k) => v[k] ?? '';

  const submit = async (e) => {
    e.preventDefault();
    try {
      // deliverySlots and maxDeliveryDays are read-only (set on the server), so they are not sent back.
      const { deliverySlots, maxDeliveryDays, ...editable } = v;
      const contact = {};
      ['contactPhone', 'contactEmail', 'storeAddress', 'openingHours', 'mapEmbedUrl'].forEach((k) => { contact[k] = text(k).trim(); }); // '' clears a field
      setSettings(await api('/settings', { method: 'PUT', body: { ...editable, ...contact, showOrderTracking: v.showOrderTracking !== false, deliveryFee: Number(v.deliveryFee), bannerIntervalSeconds: Number(v.bannerIntervalSeconds) } }));
      toast.success('Store settings saved');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <h1>Store settings</h1>
      <form className="form card pad-sm narrow" onSubmit={submit}>
        <label>Store name<input value={v.storeName} onChange={set('storeName')} required /></label>
        <label>Tagline<input value={v.tagline} onChange={set('tagline')} /></label>
        <label>Logo URL<input value={v.logoUrl} onChange={set('logoUrl')} placeholder="https://…/logo.png" /></label>
        <label>Brand colour<input type="color" value={v.primaryColor} onChange={set('primaryColor')} /></label>
        <label>Currency symbol<input value={v.currencySymbol} onChange={set('currencySymbol')} maxLength={4} required /></label>
        <label>Delivery fee (0 = free)<input type="number" min="0" step="0.01" value={v.deliveryFee} onChange={set('deliveryFee')} /></label>
        <label>Banner slide time (seconds, 2 to 30)<input type="number" min="2" max="30" step="1" value={v.bannerIntervalSeconds ?? 5} onChange={set('bannerIntervalSeconds')} required /></label>

        <fieldset className="settings-group">
          <legend>Contact &amp; location</legend>
          <p className="muted small">Shown to customers on the Contact page. Leave a field empty to hide it.</p>
          <label>Phone<input type="tel" value={text('contactPhone')} onChange={set('contactPhone')} placeholder="+91 98765 43210" autoComplete="off" data-testid="settings-phone" /></label>
          <label>Contact email<input type="email" value={text('contactEmail')} onChange={set('contactEmail')} placeholder="hello@yourstore.com" autoComplete="off" data-testid="settings-email" /></label>
          <label>Address<textarea rows="3" value={text('storeAddress')} onChange={set('storeAddress')} data-testid="settings-address" /></label>
          <label>Opening hours<input value={text('openingHours')} onChange={set('openingHours')} placeholder="Mon-Sat 9 am - 7 pm" data-testid="settings-hours" /></label>
          <label>Map embed address
            <input type="url" value={text('mapEmbedUrl')} onChange={set('mapEmbedUrl')} placeholder="https://www.openstreetmap.org/export/embed.html?…" aria-describedby="map-help" data-testid="settings-map-url" />
            <span id="map-help" className="muted small">On OpenStreetMap or Google Maps choose Share &gt; Embed a map and paste the https:// address from the iframe's src here. Leave empty to hide the map.</span>
          </label>
        </fieldset>
        <label className="check"><input type="checkbox" id="show-order-tracking" checked={v.showOrderTracking !== false} onChange={(e) => setV({ ...v, showOrderTracking: e.target.checked })} /> Show order tracking widget</label>
        <button className="btn primary">Save settings</button>
      </form>
    </div>
  );
}
