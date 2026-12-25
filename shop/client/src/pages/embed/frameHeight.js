import { useEffect, useLayoutEffect, useState } from 'react';

// The pages shown inside the iframes tell the page around them how tall they are, so each frame can grow to fit its
// content and never needs its own scrollbar. Everything is same origin; messages from anywhere else are ignored.
const MESSAGE = 'embed:height';

// Inside a frame: report the height of `ref` now and whenever it changes. Also paints the page white.
export function useReportHeight(ref) {
  useLayoutEffect(() => {
    document.body.classList.add('embed-body');
    const el = ref.current;
    if (!el || window.parent === window) return undefined; // opened directly in a tab: nobody to tell
    const send = () => window.parent.postMessage({ type: MESSAGE, height: Math.ceil(el.getBoundingClientRect().height) }, window.location.origin);
    send();
    const watcher = new ResizeObserver(send);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, [ref]);
}

// Around a frame: returns the height (px) to give the <iframe>, starting at `initial`.
export function useFrameHeight(frameRef, initial) {
  const [height, setHeight] = useState(initial);
  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== window.location.origin || e.data?.type !== MESSAGE) return;
      if (e.source !== frameRef.current?.contentWindow) return;
      const h = Number(e.data.height);
      if (h > 0) setHeight(Math.round(h) + 2); // + the frame's own 1px borders
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [frameRef]);
  return height;
}
