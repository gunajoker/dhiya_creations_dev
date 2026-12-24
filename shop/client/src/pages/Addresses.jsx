import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatAddress } from '../lib/format.js';
import AddressForm from '../components/AddressForm.jsx';
import { ErrorMsg } from '../components/Common.jsx';

export default function Addresses() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null); // null | 'new' | address
  const [error, setError] = useState('');

  useEffect(() => { api('/addresses').then(setList).catch((e) => setError(e.message)); }, []);

  const save = async (values) => {
    const isNew = editing === 'new';
    setList(await api(isNew ? '/addresses' : `/addresses/${editing._id}`, { method: isNew ? 'POST' : 'PUT', body: values }));
    setEditing(null);
    toast.success(isNew ? 'Address saved' : 'Address updated');
  };

  const remove = async (a) => {
    if (!window.confirm('Delete this address?')) return;
    try {
      setList(await api(`/addresses/${a._id}`, { method: 'DELETE' }));
      toast.success('Address deleted');
    } catch (e) { toast.error(e.message || 'Could not delete the address.'); }
  };

  const makeDefault = async (a) => {
    try {
      setList(await api(`/addresses/${a._id}`, { method: 'PUT', body: { ...a, isDefault: true } }));
      toast.success('Default address changed');
    } catch (e) { toast.error(e.message || 'Could not change the default address.'); }
  };

  return (
    <div>
      <div className="row between"><h1>My addresses</h1>{!editing && <button className="btn primary" onClick={() => setEditing('new')}>+ Add address</button>}</div>
      <ErrorMsg>{error}</ErrorMsg>
      {editing && (
        <div className="card pad-sm">
          <h3>{editing === 'new' ? 'New address' : 'Edit address'}</h3>
          <AddressForm initial={editing === 'new' ? undefined : editing} showDefault onSubmit={save} onCancel={() => setEditing(null)} />
        </div>
      )}
      {list === null && !error && <p className="muted center pad">Loading…</p>}
      {list?.length === 0 && !editing && <p className="muted center pad">No saved addresses yet.</p>}
      <div className="grid addresses">
        {list?.map((a) => (
          <div className="card pad-sm" key={a._id}>
            <div className="row between">
              <strong>{a.label}</strong>
              {a.isDefault && <span className="badge delivered">Default</span>}
            </div>
            <p>{a.fullName} · {a.phone}<br /><span className="small">{formatAddress(a)}</span></p>
            <div className="row">
              <button className="btn ghost" onClick={() => setEditing(a)}>Edit</button>
              {!a.isDefault && <button className="btn ghost" onClick={() => makeDefault(a)}>Make default</button>}
              <button className="btn ghost danger" onClick={() => remove(a)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
