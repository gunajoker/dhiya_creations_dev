import { Route, Routes, Link, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import BannerSlider from './components/BannerSlider.jsx';
import { Protected } from './components/Common.jsx';
import Login from './pages/Login.jsx';
import Shop from './pages/Shop.jsx';
import Cart from './pages/Cart.jsx';
import Checkout from './pages/Checkout.jsx';
import Orders from './pages/Orders.jsx';
import Addresses from './pages/Addresses.jsx';
import Contact from './pages/Contact.jsx';
import Invoice from './pages/Invoice.jsx';
import Profile from './pages/Profile.jsx';
import Track from './pages/Track.jsx';
import TrackWidget from './pages/embed/TrackWidget.jsx';
import PartnerWidget from './pages/embed/PartnerWidget.jsx';
import AdminLayout from './pages/admin/AdminLayout.jsx';
import Dashboard from './pages/admin/Dashboard.jsx';
import Products from './pages/admin/Products.jsx';
import Categories from './pages/admin/Categories.jsx';
import Banners from './pages/admin/Banners.jsx';
import AdminOrders from './pages/admin/AdminOrders.jsx';
import StoreSettings from './pages/admin/StoreSettings.jsx';
import { useSettings } from './context/SettingsContext.jsx';

export default function App() {
  const { settings } = useSettings();
  const { pathname, search } = useLocation();
  // The shop and the admin area use the full screen width; cart, checkout, orders... stay in a narrower column.
  const wide = pathname === '/' || pathname.startsWith('/admin');
  // Pages shown inside the tracking iframes: no navbar, banner or footer around them.
  if (pathname.startsWith('/embed')) {
    return (
      <Routes>
        <Route path="/embed/track" element={<TrackWidget />} />
        <Route path="/embed/partner" element={<PartnerWidget />} />
        <Route path="*" element={<p className="pad-sm">Page not found</p>} />
      </Routes>
    );
  }
  return (
    <>
      <Navbar />
      {/* The banner runs edge to edge, outside the padded page column */}
      {/* banner only on the plain home page, not above a product listing (search, category, filters) */}
      {pathname === '/' && !search && <BannerSlider />}
      <main className={`container ${wide ? 'wide' : ''} ${pathname === '/' ? 'home' : ''}`}>
        <Routes>
          <Route path="/" element={<Shop />} />
          <Route path="/login" element={<Login />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Protected><Checkout /></Protected>} />
          <Route path="/orders" element={<Protected><Orders /></Protected>} />
          <Route path="/orders/:id/invoice" element={<Protected><Invoice /></Protected>} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/addresses" element={<Protected><Addresses /></Protected>} />
          <Route path="/profile" element={<Protected><Profile /></Protected>} />
          <Route path="/track" element={<Protected><Track /></Protected>} />
          <Route path="/admin" element={<Protected admin><AdminLayout /></Protected>}>
            <Route index element={<Dashboard />} />
            <Route path="products" element={<Products />} />
            <Route path="categories" element={<Categories />} />
            <Route path="banners" element={<Banners />} />
            <Route path="orders" element={<AdminOrders />} />
            <Route path="settings" element={<StoreSettings />} />
          </Route>
          <Route path="*" element={<div className="card center pad"><h2>Page not found</h2><Link to="/" className="btn primary">Go to shop</Link></div>} />
        </Routes>
      </main>
      <footer className="footer muted small">
        © {new Date().getFullYear()} {settings.storeName}{settings.supportText && ` · ${settings.supportText}`} · Cash on delivery · <Link to="/contact">Contact</Link>
        {settings.showOrderTracking !== false && <> · <Link to="/track">Track order</Link></>}
      </footer>
    </>
  );
}
