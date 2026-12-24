import { useRef, useState } from 'react';
import { api, download } from '../../lib/api.js';
import { Modal } from '../Common.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import './sheet-tools.css';

const TIP_ID = 'sheet-tools-tip';
const MAX_BYTES = 2 * 1024 * 1024; // the server accepts files up to 2 MB

// Export / Template / Import buttons for the admin Products page.
//   <ProductSheetTools onImported={load} />   - onImported runs after a finished import so the list can reload.
// Also exports <SheetToolsTip /> (the muted help line) to render under the page heading.
export function SheetToolsTip() {
  return (
    <p id={TIP_ID} className="muted small sheet-tip">
      Tip: download the template, fill it in, then import it. Products with the same name are updated. Optional columns: Brand, MRP, Colours (comma-separated), Rating, Rating count, Attributes (e.g. "Collar: Spread; Fabric: Cotton").
    </p>
  );
}

export default function ProductSheetTools({ onImported }) {
  const toast = useToast();
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(''); // '' | 'export' | 'template' | 'import'
  const [result, setResult] = useState(null); // import summary shown in the modal

  // Shared by the two download buttons.
  const save = async (kind, path, fallbackName) => {
    if (busy) return;
    setBusy(kind);
    try {
      const name = await download(path, fallbackName);
      toast.success(`Downloaded ${name}`);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy('');
    }
  };

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // reset so the same file can be chosen again
    if (!file) return;
    if (!/\.xlsx$/i.test(file.name)) {
      toast.error('Please choose an Excel (.xlsx) file.');
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error('That file is larger than 2 MB. Split it into smaller files.');
      return;
    }
    setBusy('import');
    try {
      const form = new FormData();
      form.set('file', file);
      const r = await api('/products/admin/import', { method: 'POST', form });
      const failed = r.failed || [];
      const cats = r.categoriesCreated || [];
      const created = r.created || 0;
      const updated = r.updated || 0;
      if (created || updated) {
        toast.success(`Import finished: ${created} added, ${updated} updated${failed.length ? `, ${failed.length} skipped` : ''}`);
      } else {
        toast.info(failed.length ? 'Import finished: no products were added or updated' : 'Import finished: the file had no products');
      }
      if (failed.length || cats.length) setResult({ created, updated, failed, cats });
      onImported?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <>
      <div className="sheet-tools" role="group" aria-label="Excel import and export" aria-describedby={TIP_ID}>
        <button type="button" className="btn ghost" data-testid="export-products" onClick={() => save('export', '/products/admin/export', 'products.xlsx')} disabled={!!busy} title="Download all products as an Excel file">
          {busy === 'export' ? 'Exporting…' : 'Export Excel'}
        </button>
        <button type="button" className="btn ghost" data-testid="download-template" onClick={() => save('template', '/products/admin/template', 'products-template.xlsx')} disabled={!!busy} title="Download an empty Excel file with example rows">
          {busy === 'template' ? 'Preparing…' : 'Template'}
        </button>
        <button type="button" className="btn ghost" data-testid="import-products" onClick={() => fileRef.current?.click()} disabled={!!busy} aria-busy={busy === 'import'} title="Add or update products from an Excel file">
          {busy === 'import' ? 'Importing…' : 'Import Excel'}
        </button>
        <input ref={fileRef} type="file" hidden accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-testid="import-products-input" aria-label="Excel file to import" onChange={upload} />
      </div>

      {result && (
        <Modal title="Import result" onClose={() => setResult(null)}>
          <div data-testid="import-result" className="import-result">
            <p>{result.created} added, {result.updated} updated.</p>
            {result.cats.length > 0 && (
              <div>
                <h4>New categories created</h4>
                <ul className="import-cats">{result.cats.map((c) => <li key={c}>{c}</li>)}</ul>
              </div>
            )}
            {result.failed.length > 0 && (
              <div>
                <h4 role="status">{result.failed.length} {result.failed.length === 1 ? 'row was' : 'rows were'} skipped</h4>
                <p className="muted small">Fix these rows in your Excel file and import it again. All other rows were saved.</p>
                <div className="table-wrap import-failed">
                  <table>
                    <caption className="sr-only">Rows that could not be imported</caption>
                    <thead><tr><th scope="col">Row</th><th scope="col">Product</th><th scope="col">Problem</th></tr></thead>
                    <tbody>
                      {result.failed.map((f, i) => (
                        <tr key={`${f.row}-${i}`}>
                          <td>{f.row}</td>
                          <td>{f.name || <span className="muted">(no name)</span>}</td>
                          <td>{f.error}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            <div className="row">
              <button type="button" className="btn primary" onClick={() => setResult(null)} autoFocus>Close</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
