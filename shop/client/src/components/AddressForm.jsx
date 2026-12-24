import { useState } from 'react';
import { ErrorMsg } from './Common.jsx';

export const emptyAddress = { label: 'Home', fullName: '', phone: '', line1: '', line2: '', city: '', state: '', postalCode: '', country: 'India' };

// Reusable address fields. `onSubmit(values)` may be async; thrown errors are shown under the form.
export default function AddressForm({ initial = emptyAddress, submitLabel = 'Save address', onSubmit, onCancel, showDefault = false }) {
  const [v, setV] = useState({ ...emptyAddress, ...initial });
  const [isDefault, setIsDefault] = useState(!!initial.isDefault);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await onSubmit({ ...v, isDefault });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form grid2" onSubmit={submit}>
      <label>Label<input value={v.label} onChange={set('label')} placeholder="Home / Work" /></label>
      <label>Full name *<input value={v.fullName} onChange={set('fullName')} required autoComplete="name" /></label>
      <label>Phone *<input value={v.phone} onChange={set('phone')} required inputMode="tel" autoComplete="tel" /></label>
      <label>Postal code *<input value={v.postalCode} onChange={set('postalCode')} required autoComplete="postal-code" /></label>
      <label className="span2">Address line 1 *<input value={v.line1} onChange={set('line1')} required autoComplete="address-line1" /></label>
      <label className="span2">Address line 2<input value={v.line2} onChange={set('line2')} autoComplete="address-line2" /></label>
      <label>City *<input value={v.city} onChange={set('city')} required autoComplete="address-level2" /></label>
      <label>State *<input value={v.state} onChange={set('state')} required autoComplete="address-level1" /></label>
      <label>Country<input value={v.country} onChange={set('country')} /></label>
      {showDefault && (
        <label className="check span2"><input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} /> Make this my default address</label>
      )}
      <div className="span2"><ErrorMsg>{error}</ErrorMsg></div>
      <div className="span2 row">
        <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        {onCancel && <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
