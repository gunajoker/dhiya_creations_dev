import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, imageSrc } from '../lib/api.js';
import { useSettings } from '../context/SettingsContext.jsx';
import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon } from './Icons.jsx';

// Homepage ad slider. Slides are uploaded by admins (Admin -> Banners).
// Auto-advances every `bannerIntervalSeconds` (Admin -> Store settings). It pauses while the mouse is
// over it, while something inside has keyboard focus, while the tab is hidden, or when the user presses pause.
// Touch devices can swipe left/right. Renders nothing when there are no active banners.
export default function BannerSlider() {
  const { settings } = useSettings();
  const [banners, setBanners] = useState([]);
  const [index, setIndex] = useState(0);
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [tabHidden, setTabHidden] = useState(document.hidden);
  const touchStart = useRef(null);

  const count = banners.length;
  const seconds = Math.min(30, Math.max(2, Number(settings.bannerIntervalSeconds) || 5));
  const playing = count > 1 && !hover && !focused && !userPaused && !tabHidden;

  useEffect(() => {
    api('/banners').then(setBanners).catch(() => {}); // a failed ad load should never break the shop
  }, []);

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // One timer per slide: it restarts whenever the slide changes (including manual clicks),
  // so a slide you just chose always gets its full time on screen.
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % count), seconds * 1000);
    return () => clearTimeout(t);
  }, [playing, index, count, seconds]);

  useEffect(() => {
    if (index >= count && count > 0) setIndex(0);
  }, [count, index]);

  if (count === 0) return null;

  const go = (i) => setIndex(((i % count) + count) % count);

  const onTouchStart = (e) => { touchStart.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touchStart.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStart.current;
    touchStart.current = null;
    if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
  };

  return (
    <section
      className="slider"
      aria-roledescription="carousel"
      aria-label="Promotions"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      // Pause for keyboard focus only. A mouse click also focuses the arrow/dot/pause button,
      // and that must not stop the slideshow for good.
      onFocus={(e) => { if (e.target.matches(':focus-visible')) setFocused(true); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') go(index - 1);
        if (e.key === 'ArrowRight') go(index + 1);
      }}
    >
      <div className="slider-track" style={{ transform: `translateX(-${index * 100}%)` }}>
        {banners.map((b, i) => {
          const active = i === index;
          const body = (
            <>
              <img src={imageSrc(b.image)} alt={b.title || 'Promotion'} draggable="false" />
              {(b.title || b.subtitle) && (
                <div className="slide-text">
                  {b.title && <strong>{b.title}</strong>}
                  {b.subtitle && <span>{b.subtitle}</span>}
                </div>
              )}
            </>
          );
          const common = { className: 'slide-link', tabIndex: active ? 0 : -1 }; // hidden slides are skipped by Tab
          return (
            <div className="slide" key={b._id} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${count}`} aria-hidden={!active}>
              {!b.linkUrl ? (
                <div className="slide-link">{body}</div>
              ) : b.linkUrl.startsWith('/') ? (
                <Link to={b.linkUrl} {...common}>{body}</Link>
              ) : (
                <a href={b.linkUrl} target="_blank" rel="noopener noreferrer" {...common}>{body}</a>
              )}
            </div>
          );
        })}
      </div>

      {count > 1 && (
        <>
          <button type="button" className="slider-btn prev" onClick={() => go(index - 1)} aria-label="Previous banner"><ChevronLeftIcon size={24} /></button>
          <button type="button" className="slider-btn next" onClick={() => go(index + 1)} aria-label="Next banner"><ChevronRightIcon size={24} /></button>
          <div className="slider-bar">
            <div className="slider-dots">
              {banners.map((b, i) => (
                <button key={b._id} type="button" className={i === index ? 'on' : ''} onClick={() => go(i)} aria-label={`Show banner ${i + 1}`} aria-current={i === index} />
              ))}
            </div>
            <button type="button" className="slider-pause" onClick={() => setUserPaused((p) => !p)} aria-label={userPaused ? 'Play slideshow' : 'Pause slideshow'}>
              {userPaused ? <PlayIcon size={12} /> : <PauseIcon size={12} />}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
