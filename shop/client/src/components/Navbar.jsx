import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { BagIcon, DashboardIcon, LogInIcon, LogOutIcon, OrdersIcon, PinIcon, SearchIcon, UserIcon } from './Icons.jsx';

// Top bar: logo, category links, search, and icon buttons (profile menu, orders, cart).
// Search and category choices live in the URL (/?q=shoes&category=...) so the shop page and this bar stay in sync.
export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const { count } = useCart();
  const { settings } = useSettings();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const onHome = location.pathname === '/';
  const activeCategory = onHome ? params.get('category') || '' : '';

  const [categories, setCategories] = useState([]);
  const [text, setText] = useState(params.get('q') || '');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const pointerType = useRef('mouse');

  // Load the menu categories on every page (a refresh on /cart must not lose them), and reload when the shopper
  // comes back to the home page (admins may have changed them meanwhile).
  useEffect(() => {
    api('/categories').then(setCategories).catch(() => {});
  }, [onHome]);

  // Keep the search box in step with the address bar (back button, clicking a category...).
  useEffect(() => {
    if (onHome) setText(params.get('q') || '');
  }, [onHome, params]);

  // On the home page, results update as you type (after a short pause).
  useEffect(() => {
    if (!onHome) return undefined;
    const t = setTimeout(() => {
      const q = text.trim();
      if (q === (params.get('q') || '')) return;
      const next = new URLSearchParams(params);
      if (q) next.set('q', q); else next.delete('q');
      next.delete('page');
      navigate({ pathname: '/', search: next.toString() }, { replace: true });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  // From other pages, Enter takes you to the results.
  const submitSearch = (e) => {
    e.preventDefault();
    const next = new URLSearchParams(onHome ? params : undefined);
    const q = text.trim();
    if (q) next.set('q', q); else next.delete('q');
    next.delete('page');
    navigate({ pathname: '/', search: next.toString() });
  };

  // Close the profile menu on navigation, Escape, or a click elsewhere.
  useEffect(() => setMenuOpen(false), [location.pathname]);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDown = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [menuOpen]);

  const doLogout = () => {
    logout();
    setMenuOpen(false);
    toast.info("You've been logged out");
    navigate('/');
  };

  return (
    <header className="nav">
      <div className="nav-inner">
        <Link to="/" className="brand">
          {settings.logoUrl && <img src={settings.logoUrl} alt="" />}
          <span>{settings.storeName}</span>
        </Link>

        <nav className="nav-cats" aria-label="Categories">
          <Link to="/" className={onHome && !activeCategory ? 'active' : ''}>All</Link>
          {categories.filter((c) => c.showInMenu).map((c) => (
            <Link key={c._id} to={`/?category=${c._id}`} className={activeCategory === c._id ? 'active' : ''}>{c.name}</Link>
          ))}
        </nav>

        <form className="nav-search" role="search" onSubmit={submitSearch}>
          <SearchIcon size={20} />
          <input className="nav-search-input" type="search" value={text} onChange={(e) => setText(e.target.value)}
            placeholder="Search for products" aria-label="Search products" />
        </form>

        <div className="nav-actions">
          {/* Mouse: opens on hover. Touch / keyboard: tap or Enter toggles (a tap also fires "hover", so touch must not open on enter). */}
          <div
            className="nav-menu"
            ref={menuRef}
            onPointerEnter={(e) => { pointerType.current = e.pointerType; if (e.pointerType === 'mouse') setMenuOpen(true); }}
            onPointerLeave={(e) => { if (e.pointerType === 'mouse') setMenuOpen(false); }}
          >
            <button
              type="button"
              className="nav-icon"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={(e) => (e.detail > 0 && pointerType.current === 'mouse' ? setMenuOpen(true) : setMenuOpen((o) => !o))}
            >
              <UserIcon /><span>{user ? 'Profile' : 'Account'}</span>
            </button>
            {menuOpen && (
              <div className="dropdown" role="menu">
                {user ? (
                  <>
                    <div className="dropdown-head"><strong>Hello, {user.name.split(' ')[0]}</strong><span className="muted small">{user.email}</span></div>
                    <Link role="menuitem" to="/profile"><UserIcon size={18} /> My profile</Link>
                    <Link role="menuitem" to="/orders"><OrdersIcon size={18} /> My orders</Link>
                    <Link role="menuitem" to="/addresses"><PinIcon size={18} /> Saved addresses</Link>
                    {isAdmin && <Link role="menuitem" to="/admin"><DashboardIcon size={18} /> Admin panel</Link>}
                    <button type="button" role="menuitem" onClick={doLogout}><LogOutIcon size={18} /> Log out</button>
                  </>
                ) : (
                  <>
                    <div className="dropdown-head"><strong>Welcome</strong><span className="muted small">Log in to see your orders</span></div>
                    <Link role="menuitem" to="/login"><LogInIcon size={18} /> Log in / Sign up</Link>
                  </>
                )}
              </div>
            )}
          </div>

          {user && <NavLink to="/orders" className="nav-icon"><OrdersIcon /><span>Orders</span></NavLink>}
          {isAdmin && <NavLink to="/admin" className="nav-icon"><DashboardIcon /><span>Admin</span></NavLink>}
          <NavLink to="/cart" className="nav-icon" aria-label={`Cart, ${count} items`}>
            <span className="nav-icon-wrap"><BagIcon />{count > 0 && <b className="cart-count">{count > 99 ? '99+' : count}</b>}</span>
            <span>Cart</span>
          </NavLink>
        </div>
      </div>
    </header>
  );
}
