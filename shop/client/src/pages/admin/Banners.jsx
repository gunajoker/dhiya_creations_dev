import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { api, imageSrc } from '../../lib/api.js';
import { ErrorMsg, Modal } from '../../components/Common.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import './banners-dnd.css';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB, same limit as the server

const thumbStyle = { width: 120, height: 48, objectFit: 'cover', borderRadius: 6, display: 'block' };

// Drop area for the banner image: drop a file on it, or click / press Enter / Space to open the file dialog.
function ImageDropZone({ file, onFile }) {
  const toast = useToast();
  const inputRef = useRef(null);
  const [over, setOver] = useState(false);

  // Checks type and size, then hands the file up; otherwise explains why it was refused.
  const accept = (f) => {
    if (!f) return;
    if (!IMAGE_TYPES.includes(f.type)) return toast.error('Please choose a JPG, PNG, WEBP or GIF image.');
    if (f.size > MAX_IMAGE_BYTES) return toast.error('That image is larger than 3 MB. Please choose a smaller one.');
    onFile(f);
  };
  const open = () => inputRef.current?.click();

  return (
    <div className="span2">
      <div className="dropzone-label" id="banner-drop-label">Banner image</div>
      <div
        className={`dropzone${over ? ' over' : ''}`}
        data-testid="banner-dropzone"
        role="button"
        tabIndex={0}
        aria-labelledby="banner-drop-label"
        aria-describedby="banner-drop-help"
        onClick={open}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }}
        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); accept(e.dataTransfer.files?.[0]); }}
      >
        <span className="dropzone-title">Drag an image here, or click to browse</span>
        <span className="muted small" id="banner-drop-help">JPG, PNG, WEBP or GIF, max 3 MB</span>
        {file && <span className="dropzone-file" role="status">Selected: <strong>{file.name}</strong></span>}
      </div>
      <input
        ref={inputRef}
        type="file"
        hidden
        data-testid="banner-file-input"
        aria-label="Upload banner image"
        accept={IMAGE_TYPES.join(',')}
        onChange={(e) => { accept(e.target.files?.[0]); e.target.value = ''; }}
      />
      {file && <button type="button" className="link" onClick={() => onFile(null)}>Remove selected file</button>}
    </div>
  );
}

function BannerForm({ banner, nextOrder, onSaved, onClose }) {
  const toast = useToast();
  const [v, setV] = useState(
    banner
      ? { title: banner.title || '', subtitle: banner.subtitle || '', linkUrl: banner.linkUrl || '', active: banner.active, image: banner.image || '' }
      : { title: '', subtitle: '', linkUrl: '', active: true, image: '' }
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
    // The order is set by dragging in the list; a new banner just goes to the end (edits keep their place).
    if (!banner) form.set('sortOrder', String(nextOrder));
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
      <label className="check span2"><input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /> Visible</label>

      <ImageDropZone file={file} onFile={setFile} />
      <label className="span2">…or paste an image URL<input value={v.image} onChange={set('image')} placeholder="https://…" /></label>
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
  const [dragId, setDragId] = useState(null); // banner being dragged
  const [drop, setDrop] = useState(null); // { id, pos: 'before' | 'after' } = where it would land
  const [saving, setSaving] = useState(false);
  const [announce, setAnnounce] = useState(''); // screen-reader message after a move
  const focusAfter = useRef(null); // { id, dir } = keep keyboard focus on the moved row's button
  const tableRef = useRef(null);

  const load = useCallback(() => {
    api('/banners/admin').then(setList).catch((e) => toast.error(e.message));
  }, [toast]);

  useEffect(load, [load]);

  // After a keyboard move, put focus back on the same button (or its twin if it is now disabled at the list end).
  useEffect(() => {
    const f = focusAfter.current;
    if (!f) return;
    focusAfter.current = null;
    const row = tableRef.current?.querySelector(`[data-banner-id="${f.id}"]`);
    const btn = row?.querySelector(`[data-testid="banner-${f.dir}"]`);
    const twin = row?.querySelector(`[data-testid="banner-${f.dir === 'up' ? 'down' : 'up'}"]`);
    (btn && !btn.disabled ? btn : twin)?.focus();
  }, [list]);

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

  // Shows the new order straight away, saves it, and puts the old order back if the server refuses.
  const saveOrder = async (next) => {
    const previous = list;
    setList(next);
    setSaving(true);
    try {
      setList(await api('/banners/order', { method: 'PUT', body: { ids: next.map((b) => b._id) } }));
      toast.success('Banner order saved');
    } catch (e) {
      setList(previous);
      toast.error(e.message);
      load(); // e.g. 409: the list changed elsewhere, so show the real one
    } finally {
      setSaving(false);
    }
  };

  // Moves banner `id` so it sits before/after `targetId` (drag and drop).
  const moveTo = (id, targetId, pos) => {
    const from = list.findIndex((b) => b._id === id);
    const target = list.findIndex((b) => b._id === targetId);
    if (from < 0 || target < 0 || id === targetId) return;
    let at = pos === 'after' ? target + 1 : target;
    if (from < at) at -= 1;
    if (at === from) return; // dropped where it already is
    const next = list.filter((b) => b._id !== id);
    next.splice(at, 0, list[from]);
    saveOrder(next);
  };

  // Moves banner `id` one place up (-1) or down (+1) (buttons).
  const step = (id, delta) => {
    const from = list.findIndex((b) => b._id === id);
    const to = from + delta;
    if (saving || from < 0 || to < 0 || to >= list.length) return;
    const next = [...list];
    [next[from], next[to]] = [next[to], next[from]];
    focusAfter.current = { id, dir: delta < 0 ? 'up' : 'down' };
    setAnnounce(`${list[from].title || 'Banner'} moved to position ${to + 1} of ${list.length}`);
    saveOrder(next);
  };

  const endDrag = () => { setDragId(null); setDrop(null); };

  const onDragOver = (e, id) => {
    if (!dragId || saving) return;
    e.preventDefault(); // allows dropping here
    e.dataTransfer.dropEffect = 'move';
    if (id === dragId) { setDrop(null); return; }
    const box = e.currentTarget.getBoundingClientRect();
    const pos = e.clientY < box.top + box.height / 2 ? 'before' : 'after';
    setDrop((d) => (d && d.id === id && d.pos === pos ? d : { id, pos }));
  };

  return (
    <div>
      <div className="row between wrap">
        <h1>Banners</h1>
        <button className="btn primary" onClick={() => setEditing('new')}>+ Add banner</button>
      </div>
      <p className="muted small banner-hint" id="banner-dnd-hint">Drag the handle to change the order the slides appear in. You can also use the up and down buttons.</p>
      <div className="banner-sr-live" role="status" aria-live="polite">{announce}</div>

      <div className="table-wrap card">
        <table className="banner-table" ref={tableRef}>
          <thead><tr><th><span className="banner-sr-live">Drag</span></th><th></th><th>Title</th><th>Link</th><th>Order</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {list.map((b, i) => (
              <tr
                key={b._id}
                data-testid="banner-row"
                data-banner-id={b._id}
                className={`banner-row${dragId === b._id ? ' dragging' : ''}${drop?.id === b._id ? ` drop-${drop.pos}` : ''}`}
                draggable={!saving}
                aria-describedby="banner-dnd-hint"
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', b._id); // Firefox needs some data to start a drag
                  setDragId(b._id);
                }}
                onDragOver={(e) => onDragOver(e, b._id)}
                onDrop={(e) => {
                  e.preventDefault();
                  const pos = drop?.id === b._id ? drop.pos : 'before';
                  const id = dragId;
                  endDrag();
                  if (id) moveTo(id, b._id, pos);
                }}
                onDragEnd={endDrag}
              >
                <td className="banner-handle-cell"><span className="banner-handle" data-testid="banner-handle" title="Drag to reorder" aria-hidden="true">⠿</span></td>
                <td><img className="banner-thumb" style={thumbStyle} src={imageSrc(b.image)} alt={b.title || 'Banner'} loading="lazy" draggable="false" /></td>
                <td>{b.title || <span className="muted">(no title)</span>}</td>
                <td>{b.linkUrl || <span className="muted">-</span>}</td>
                <td>
                  <span className="banner-move">
                    <button type="button" className="btn ghost" data-testid="banner-up" onClick={() => step(b._id, -1)} disabled={i === 0 || saving} aria-label={`Move up: ${b.title || 'banner ' + (i + 1)}`} title="Move up">↑</button>
                    <span className="banner-pos" aria-label={`Position ${i + 1} of ${list.length}`}>{i + 1}</span>
                    <button type="button" className="btn ghost" data-testid="banner-down" onClick={() => step(b._id, 1)} disabled={i === list.length - 1 || saving} aria-label={`Move down: ${b.title || 'banner ' + (i + 1)}`} title="Move down">↓</button>
                  </span>
                </td>
                <td>{b.active ? 'Visible' : <span className="muted">Hidden</span>}</td>
                <td className="nowrap">
                  <button className="btn ghost" onClick={() => setEditing(b)} aria-label={`Edit banner ${b.title || ''}`.trim()}>Edit</button>
                  <button className="btn ghost danger" onClick={() => remove(b)} aria-label={`Delete banner ${b.title || ''}`.trim()}>Delete</button>
                </td>
              </tr>
            ))}
            {list.length === 0 && <tr><td colSpan="7" className="muted center">No banners yet. Add one to show ads on the home page.</td></tr>}
          </tbody>
        </table>
      </div>

      {editing && (
        <Modal title={editing === 'new' ? 'Add banner' : 'Edit banner'} onClose={() => setEditing(null)}>
          <BannerForm banner={editing === 'new' ? null : editing} nextOrder={list.reduce((m, b) => Math.max(m, (b.sortOrder ?? 0) + 1), 0)} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
        </Modal>
      )}
    </div>
  );
}
