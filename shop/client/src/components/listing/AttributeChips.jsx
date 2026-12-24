import { useEffect, useRef, useState } from 'react';
import { withSelected } from './FiltersSidebar.jsx';

const FIRST = 6;

// Top bar: one dropdown chip per product attribute the server reports (Collar, Fabric, ...).
// A chip opens a small panel of checkboxes; Escape or a click outside closes it.
export default function AttributeChips({ attributes, selected, onToggle }) {
  const [openName, setOpenName] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!openName) return undefined;
    const onDown = (e) => { if (rootRef.current && !rootRef.current.contains(e.target)) setOpenName(null); };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      const chip = [...(rootRef.current?.querySelectorAll('.attr-chip') || [])].find((b) => b.dataset.name === openName);
      setOpenName(null);
      chip?.focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [openName]);

  // Server attributes, plus any attribute ticked in the address bar that the server no longer lists.
  const list = (Array.isArray(attributes) ? attributes : []).filter((a) => a && a.name);
  const names = new Set(list.map((a) => a.name));
  const all = [...list, ...Object.keys(selected).filter((n) => !names.has(n)).map((name) => ({ name, values: [] }))];
  if (all.length === 0) return <div className="attr-chips" />;

  const shown = showAll ? all : all.filter((a, i) => i < FIRST || (selected[a.name] || []).length > 0 || a.name === openName);
  const hidden = all.length - shown.length;

  return (
    <div className="attr-chips" ref={rootRef}>
      {shown.map((a) => {
        const picked = selected[a.name] || [];
        const values = withSelected(a.values, picked);
        const open = openName === a.name;
        return (
          <div className="attr-item" key={a.name}>
            <button
              type="button" className={`attr-chip${picked.length ? ' on' : ''}${open ? ' open' : ''}`}
              data-testid={`attr-chip-${a.name}`} data-name={a.name}
              aria-haspopup="true" aria-expanded={open}
              onClick={() => setOpenName(open ? null : a.name)}
            >
              {a.name}
              {picked.length > 0 && <span className="attr-picked" aria-label={`${picked.length} selected`}>{picked.length}</span>}
              <span className="caret" aria-hidden="true" />
            </button>
            {open && (
              <div className="attr-menu" data-testid={`attr-menu-${a.name}`} role="group" aria-label={a.name}>
                {values.map((v) => (
                  <label className="filter-opt" key={v.value}>
                    <input type="checkbox" value={v.value} checked={picked.includes(String(v.value))} onChange={() => onToggle(a.name, String(v.value))} />
                    <span className="opt-name">{v.value}</span>{' '}
                    <span className="count">({v.count ?? 0})</span>
                  </label>
                ))}
                {values.length === 0 && <p className="filter-none">No options</p>}
              </div>
            )}
          </div>
        );
      })}
      {(hidden > 0 || (showAll && all.length > FIRST)) && (
        <button type="button" className="attr-more" data-testid="attr-more" aria-expanded={showAll} onClick={() => setShowAll((s) => !s)}>
          {showAll ? 'Show less' : `+ ${hidden} more`}
        </button>
      )}
    </div>
  );
}
