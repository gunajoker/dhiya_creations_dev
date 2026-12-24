import { useEffect, useRef, useState } from 'react';

// Two-handle price slider made of two overlapped native range inputs (keyboard and screen-reader friendly).
// The handles move freely while dragging; the chosen range is reported (onCommit) when the handle is
// released, or ~300 ms after the last keyboard / scripted change. The minimum can never pass the maximum.
export default function PriceSlider({ min, max, valueMin, valueMax, onCommit, format }) {
  const clamp = (v) => Math.min(max, Math.max(min, v));
  const urlLo = valueMin == null ? min : clamp(valueMin);
  const urlHi = Math.max(urlLo, valueMax == null ? max : clamp(valueMax));

  const [range, setRange] = useState([urlLo, urlHi]);
  const latest = useRef(range);
  const dragging = useRef(false);
  const dirty = useRef(false); // a local change that has not been reported yet
  const timer = useRef(null);

  // Follow the address bar (back button, "Clear all", a removed chip) and new bounds from the server.
  // A change the shopper is still making wins over a late update from the address bar.
  useEffect(() => {
    if (dragging.current || dirty.current) return;
    latest.current = [urlLo, urlHi];
    setRange([urlLo, urlHi]);
  }, [urlLo, urlHi]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const commit = useRef(null);
  commit.current = () => {
    clearTimeout(timer.current);
    dirty.current = false;
    const [lo, hi] = latest.current;
    if (lo === urlLo && hi === urlHi) return;
    onCommit(lo, hi, lo <= min && hi >= max);
  };

  const change = (which, raw) => {
    const v = clamp(Number(raw));
    let [lo, hi] = latest.current;
    if (which === 'min') lo = Math.min(v, hi); else hi = Math.max(v, lo);
    latest.current = [lo, hi];
    dirty.current = true;
    setRange([lo, hi]);
    clearTimeout(timer.current);
    if (!dragging.current) timer.current = setTimeout(() => commit.current(), 300);
  };

  const startDrag = () => {
    dragging.current = true;
    const end = () => {
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      dragging.current = false;
      commit.current();
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  const [lo, hi] = range;
  const span = max - min || 1;
  const left = ((lo - min) / span) * 100;
  const right = 100 - ((hi - min) / span) * 100;

  return (
    <div className="price-slider">
      <div className="price-track" aria-hidden="true">
        <div className="price-fill" style={{ left: `${left}%`, right: `${right}%` }} />
      </div>
      <input
        type="range" className="price-range" data-testid="price-min" aria-label="Minimum price"
        min={min} max={max} step={1} value={lo}
        aria-valuetext={format(lo)}
        style={{ zIndex: lo - min > span / 2 ? 3 : 1 }}
        onChange={(e) => change('min', e.target.value)}
        onPointerDown={startDrag}
        onBlur={() => commit.current()}
      />
      <input
        type="range" className="price-range" data-testid="price-max" aria-label="Maximum price"
        min={min} max={max} step={1} value={hi}
        aria-valuetext={format(hi)}
        style={{ zIndex: 2 }}
        onChange={(e) => change('max', e.target.value)}
        onPointerDown={startDrag}
        onBlur={() => commit.current()}
      />
      <p className="price-label" data-testid="price-label">{format(lo)} - {format(hi)}</p>
    </div>
  );
}
