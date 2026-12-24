import { useEffect, useMemo, useState, useCallback } from 'react';
import { api, imageSrc } from '../../lib/api.js';
import { ErrorMsg, Modal } from '../../components/Common.jsx';
import { useToast } from '../../context/ToastContext.jsx';

const thumbStyle = { width: 120, height: 48, objectFit: 'cover', borderRadius: 6, display: 'block' };

function BannerForm({ banner, onSaved, onClose }) {
  const toast = useToast();
  const [v, setV] = useState(
    banner
      ? { title: banner.title || '', subtitle: banner.subtitle || '', linkUrl: banner.linkUrl || '', sortOrder: String(banner.sortOrder ?? 0), active: banner.active, image: banner.image || '' }
      : { title: '', subtitle: '', linkUrl: '', sortOrder: '0', active: true, image: '' }
  );
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  // Live preview of the chosen file; the object URL is released when it changes or the form closes.
  const filePreview = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  useEffect(() => () => { if (filePreview) URL.revokeObjectURL(filePreview); }, [filePreview]);
  const preview = filePreview || imageSrc(v.image.trim());

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!file && !v.image.trim()) {
      setError('Please upload an image or enter an image URL.');
      return;
    }
    setBusy(true);
    const form = new FormData();
    form.set('title', v.title);
    form.set('subtitle', v.subtitle);
    form.set('linkUrl', v.linkUrl);
    form.set('sortOrder', String(parseInt(v.sortOrder, 10) || 0));
    form.set('active', String(v.active));
    if (file) form.set('imageFile', file);
    else form.set('image', v.image.trim());
    try {
      await api(banner ? `/banners/${banner._id}` : '/banners', { method: banner ? 'PUT' : 'POST', form });
      toast.success(banner ? 'Banner updated' : 'Banner added');
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form className="form grid2" onSubmit={submit}>
      <label className="span2">Title<input value={v.title} onChange={set('title')} maxLength={120} /></label>
      <label className="span2">Subtitle<input value={v.subtitle} onChange={set('subtitle')} maxLength={250} /></label>
      <label className="span2">Link URL<input value={v.linkUrl} onChange={set('linkUrl')} placeholder="https://… or /  (optional)" /></label>
      <label>Display order
        <input type="number" step="1" value={v.sortOrder} onChange={set('sortOrder')} />
        <span className="muted small">Lower numbers show first</span>
      </label>
      <label className="check"><input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /> Visible</label>

      <label>Upload image (JPG/PNG/WEBP/GIF)<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => setFile(e.target.files[0] || null)} /></label>
      <label>…or image URL<input value={v.image} onChange={set('image')} placeholder="https://…" /></label>
      <p className="span2 muted small">Banners run the full width of the screen. Recommended image size 1920 × 600 px (wide). Max 3 MB.</p>
      {preview && <div className="span2"><img className="preview" src={preview} alt="Banner preview" /></div>}

      <div className="span2"><ErrorMsg>{error}</ErrorMsg></div>
      <div className="span2 row">
        <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : banner ? 'Save changes' : 'Add banner'}</button>
        <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}

export default function Banners() {
  const toast = useToast();
  const [list, setList] = useState([]);
  const [editing, setEditing] = useState(null); // null | 'new' | banner

  const load = useCallback(() => {
    api('/banners/admin').then(setList).catch((e) => toast.error(e.message));
  }, [toast]);

  useEffect(load, [load]);

  const remove = async (b) => {
    if (!window.confirm(`Delete banner "${b.title || '(no title)'}"?`)) return;
    try {
      await api(`/banners/${b._id}`, { method: 'DELETE' });
      toast.success('Banner deleted');
      load();
    } catch (e) {
      toast.error(e.message);
    }
  };

  return (
    <div>
      <div className="row between wrap">
        <h1>Banners</h1>
        <button className="btn primary" onClick={() => setEditing('new')}>+ Add banner</button>
      </div>

      <div className="table-wrap card">
        <table>
          <thead><tr><th></th><th>Title</th><th>Link</th><th>Order</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {list.map((b) => (
              <tr key={b._id}>
                <td><img className="banner-thumb" style={thumbStyle} src={imageSrc(b.image)} alt={b.title || 'Banner'} loading="lazy" /></td>
                <td>{b.title || <span className="muted">(no title)</span>}</td>
                <td>{b.linkUrl || <span className="muted">-</span>}</td>
                <td>{b.sortOrder}</td>
                <td>{b.active ? 'Visible' : <span className="muted">Hidden</span>}</td>
                <td className="nowrap">
                  <button className="btn ghost" onClick={() => setEditing(b)} aria-label={`Edit banner ${b.title || ''}`.trim()}>Edit</button>
                  <button className="btn ghost danger" onClick={() => remove(b)} aria-label={`Delete banner ${b.title || ''}`.trim()}>Delete</button>
                </td>
              </tr>
            ))}
            {list.length === 0 && <tr><td colSpan="6" className="muted center">No banners yet. Add one to show ads on the home page.</td></tr>}
          </tbody>
        </table>
      </div>

      {editing && (
        <Modal title={editing === 'new' ? 'Add banner' : 'Edit banner'} onClose={() => setEditing(null)}>
          <BannerForm banner={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
        </Modal>
      )}
    </div>
  );
}
