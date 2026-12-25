import { useEffect, useRef } from 'react';
import { useFrameHeight } from '../pages/embed/frameHeight.js';
import '../pages/embed/embed.css';

// The order tracking iframe, used on /profile and /track. `order` (optional) is the order number to show.
// `request` is a counter: raise it to load `order` again and scroll the frame into view (the shopper may have
// typed another number inside the frame meanwhile, so the same address has to be loaded afresh).
export default function TrackFrame({ order = '', request = 0 }) {
  const frameRef = useRef(null);
  const height = useFrameHeight(frameRef, 150);
  const src = order ? `/embed/track?order=${encodeURIComponent(order)}` : '/embed/track';

  useEffect(() => {
    if (request > 0) frameRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [request]);

  return (
    <iframe
      key={request}
      ref={frameRef}
      id="track-frame"
      name="track-frame"
      data-testid="track-frame"
      title="Track your order"
      className="embed-frame"
      style={{ height }}
      src={src}
    />
  );
}
