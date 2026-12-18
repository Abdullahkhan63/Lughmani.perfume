import React, { useState, useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';

export default function Navbar() {
  const { cartCount, setCartOpen } = useCart();
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();
  const [categories, setCategories] = useState([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileCatOpen, setMobileCatOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [deliverySettings, setDeliverySettings] = useState({
    delivery_fee: 250,
    extra_item_delivery_fee: 100,
    free_delivery_threshold: 0
  });
  const [storeInfo, setStoreInfo] = useState({ storeName: 'LUGHMANI PERFUME' });

  const isHome = location.pathname === '/';

  useEffect(() => {
    setMobileMenuOpen(false);
    setDropdownOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 40);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    fetch('/api/categories')
      .then(res => res.json())
      .then(data => setCategories(Array.isArray(data) ? data : []))
      .catch(err => console.error('Error fetching categories:', err));

    fetch('/api/settings/delivery')
      .then(res => res.json())
      .then(data => { if (data) setDeliverySettings(data); })
      .catch(() => {});

    fetch('/api/settings/store-info')
      .then(res => res.json())
      .then(data => { if (data && data.storeName) setStoreInfo(data); })
      .catch(() => {});
  }, []);

  const baseFee = parseFloat(deliverySettings?.delivery_fee ?? 250);
  const extraFee = parseFloat(deliverySettings?.extra_item_delivery_fee ?? 100);
  const freeThreshold = parseFloat(deliverySettings?.free_delivery_threshold ?? 0);

  return (
    <header className={`gucci-header ${scrolled || !isHome ? 'solid' : 'transparent'}`}>
      {/* Top Announcement Bar — Always visible, never overlaps navbar */}
      <div className="gucci-announcement-bar">
        <span>
          NATIONWIDE DELIVERY:{' '}
          {baseFee === 0 && extraFee === 0
            ? 'COMPLIMENTARY SHIPPING ON ALL ORDERS'
            : `1 PERFUME PKR ${baseFee.toLocaleString()}${extraFee > 0 ? ` • +PKR ${extraFee.toLocaleString()} PER EXTRA PERFUME` : ''}`}
          {freeThreshold > 0 ? ` • FREE ABOVE PKR ${freeThreshold.toLocaleString()}` : ''}
          {'  |  '}CASH ON DELIVERY AVAILABLE
        </span>
      </div>

      {/* Main 3-Column Luxury Navigation */}
      <nav className="gucci-nav">
        {/* Mobile Hamburger Button (shown <= 960px) */}
        <button
          type="button"
          className="gucci-icon-btn gucci-mobile-menu-btn"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          )}
        </button>

        <div className="gucci-nav-left">
          <NavLink to="/" end>Home</NavLink>
          <div
            className="nav-category-wrapper"
            onMouseEnter={() => setDropdownOpen(true)}
            onMouseLeave={() => setDropdownOpen(false)}
          >
            <NavLink to="/products" className={({ isActive }) => isActive ? 'nav-category-trigger active' : 'nav-category-trigger'}>
              Collections ▾
            </NavLink>
            <div className={`nav-category-dropdown ${dropdownOpen ? 'open' : ''}`}>
              <Link to="/products" onClick={() => setDropdownOpen(false)}>All Fragrances</Link>
              {categories.map(cat => (
                <Link
                  key={cat.id}
                  to={`/products?category=${cat.id}`}
                  onClick={() => setDropdownOpen(false)}
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          </div>
          <NavLink to="/about">Our Story</NavLink>
        </div>

        <Link to="/" className="gucci-brand">
          {(storeInfo.storeName || 'LUGHMANI PERFUME').toUpperCase()}
        </Link>

        <div className="gucci-nav-right">
          <NavLink to="/track-order" className="gucci-nav-link-desktop">Track Order</NavLink>
          <NavLink to="/reviews" className="gucci-nav-link-desktop">Reviews</NavLink>
          <NavLink to="/contact" className="gucci-nav-link-desktop">Contact</NavLink>

          <button
            className="gucci-icon-btn"
            onClick={toggleTheme}
            title={isDark ? 'Switch to Day Mode' : 'Switch to Night Mode'}
            aria-label={isDark ? 'Switch to Day Mode' : 'Switch to Night Mode'}
          >
            {isDark ? '☀️' : '🌙'}
          </button>

          <button
            className="gucci-icon-btn gucci-bag-btn"
            onClick={() => setCartOpen(true)}
            title="Shopping Bag"
            aria-label="Shopping Bag"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <path d="M16 10a4 4 0 01-8 0" />
            </svg>
            {cartCount > 0 && <span className="gucci-bag-count">{cartCount}</span>}
          </button>
        </div>
      </nav>

      {/* Mobile Slide-Out Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lp-mobile-drawer-overlay" onClick={() => setMobileMenuOpen(false)}>
          <div className="lp-mobile-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="lp-mobile-drawer-header">
              <span className="lp-mobile-drawer-brand">
                {(storeInfo.storeName || 'LUGHMANI PERFUME').toUpperCase()}
              </span>
              <button
                type="button"
                className="lp-mobile-drawer-close"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
              >
                ✕
              </button>
            </div>

            <div className="lp-mobile-drawer-links">
              <NavLink to="/" end onClick={() => setMobileMenuOpen(false)}>Home</NavLink>

              <button
                type="button"
                className="lp-mobile-drawer-accordion"
                onClick={() => setMobileCatOpen((p) => !p)}
                aria-expanded={mobileCatOpen}
              >
                <span>Collections</span>
                <span>{mobileCatOpen ? '▴' : '▾'}</span>
              </button>
              {mobileCatOpen && (
                <div className="lp-mobile-drawer-sublinks">
                  <Link to="/products" onClick={() => setMobileMenuOpen(false)}>All Fragrances</Link>
                  {categories.map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/products?category=${cat.id}`}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      {cat.name}
                    </Link>
                  ))}
                </div>
              )}

              <NavLink to="/about" onClick={() => setMobileMenuOpen(false)}>Our Story</NavLink>
              <NavLink to="/track-order" onClick={() => setMobileMenuOpen(false)}>Track Order</NavLink>
              <NavLink to="/my-orders" onClick={() => setMobileMenuOpen(false)}>My Orders</NavLink>
              <NavLink to="/reviews" onClick={() => setMobileMenuOpen(false)}>Reviews</NavLink>
              <NavLink to="/contact" onClick={() => setMobileMenuOpen(false)}>Contact</NavLink>
            </div>

            <div className="lp-mobile-drawer-footer">
              <button
                type="button"
                className="lp-mobile-drawer-theme"
                onClick={toggleTheme}
              >
                {isDark ? '☀️ Switch to Day Mode' : '🌙 Switch to Night Mode'}
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
