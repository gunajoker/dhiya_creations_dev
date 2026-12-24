import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { useToast } from '../../context/ToastContext.jsx';

// Must match MAX_MENU_CATEGORIES in server/src/config/storeConfig.js (the server enforces it).
const MENU_LIMIT = 5;

export default function Categories() {
  const toast = useToast();
  const [list, setList] = useState([]);
  const [name, setName] = useState('');
  const [editId, setEditId] = useState(null);
  const [editName, setEditName] = useState('');

  const load = () => api('/categories').then(setList).catch((e) => toast.error(e.message));
  useEffect(() => { load(); }, []);

  // fn performs the change; msg is the success toast shown after it works.
  const run = async (fn, msg) => {
    try { await fn(); toast.success(msg); await load(); } catch (e) { toast.error(e.message); }
  };

  const inMenu = list.filter((c) => c.showInMenu).length;
  const menuFull = inMenu >= MENU_LIMIT;

  return (
    <div>
      <h1>Categories</h1>
      <p className="muted">
        Top menu: <strong>{inMenu} of {MENU_LIMIT}</strong> slots used. Only ticked categories appear as links in the shop's top menu;
        the others are still shown as sections on the homepage.{menuFull && ' Untick one to free a slot.'}
      </p>
      <form className="row" onSubmit={(e) => { e.preventDefault(); run(async () => { await api('/categories', { method: 'POST', body: { name } }); setName(''); }, `Category "${name}" added`); }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category name" required maxLength={60} aria-label="New category name" />
        <button className="btn primary">Add</button>
      </form>

      <div className="card table-wrap">
        <table>
          <tbody>
            {list.map((c) => (
              <tr key={c._id}>
                <td>
                  {editId === c._id
                    ? <input value={editName} onChange={(e) => setEditName(e.target.value)} autoFocus aria-label="Category name" />
                    : c.name}
                </td>
                <td className="nowrap">
                  <label className="check" title={!c.showInMenu && menuFull ? 'The top menu is full - untick another category first' : ''}>
                    <input
                      type="checkbox"
                      checked={!!c.showInMenu}
                      disabled={!c.showInMenu && menuFull}
                      onChange={(e) => run(() => api(`/categories/${c._id}`, { method: 'PUT', body: { showInMenu: e.target.checked } }), e.target.checked ? `"${c.name}" added to the top menu` : `"${c.name}" removed from the top menu`)}
                    />
                    Show in top menu
                  </label>
                </td>
                <td className="nowrap right">
                  {editId === c._id ? (
                    <>
                      <button className="btn primary" onClick={() => run(async () => { await api(`/categories/${c._id}`, { method: 'PUT', body: { name: editName } }); setEditId(null); }, `Category renamed to "${editName}"`)}>Save</button>
                      <button className="btn ghost" onClick={() => setEditId(null)}>Cancel</button>
                    </>
                  ) : (
                    <>
                      <button className="btn ghost" onClick={() => { setEditId(c._id); setEditName(c.name); }}>Rename</button>
                      <button className="btn ghost danger" onClick={() => window.confirm(`Delete "${c.name}"?`) && run(() => api(`/categories/${c._id}`, { method: 'DELETE' }), `Category "${c.name}" deleted`)}>Delete</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {list.length === 0 && <tr><td className="muted center">No categories yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
