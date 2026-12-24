import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

// Branding and basics, saved in the database - change the look of the store without touching code.
export default function StoreSettings() {
  const { settings, setSettings } = useSettings();
  const toast = useToast();
  const [v, setV] = useState({ ...settings });
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    try {
      setSettings(await api('/settings', { method: 'PUT', body: { ...v, deliveryFee: Number(v.deliveryFee), bannerIntervalSeconds: Number(v.bannerIntervalSeconds) } }));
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
        <button className="btn primary">Save settings</button>
      </form>
    </div>
  );
}
