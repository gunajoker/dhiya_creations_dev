import { useSearchParams } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext.jsx';
import TrackFrame from '../components/TrackFrame.jsx';
import './profile.css';

// Standalone tracking page: the same tracker iframe as on the profile page. /track?order=ORD-... opens that order.
export default function Track() {
  const { settings } = useSettings();
  const [params] = useSearchParams();
  const enabled = settings.showOrderTracking !== false;
  return (
    <div data-testid="track-page">
      <h1>Track your order</h1>
      {enabled ? (
        <section id="track-section" className="card pad-sm" aria-label="Order tracker">
          <TrackFrame order={(params.get('order') || '').trim()} />
        </section>
      ) : (
        <div className="card center pad"><p id="tracking-off">Order tracking is switched off</p></div>
      )}
    </div>
  );
}
