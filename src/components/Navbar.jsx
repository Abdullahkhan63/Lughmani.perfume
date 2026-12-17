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
  const [scrolled, setScrolled] = useState(false);
  const [deliverySettings, setDeliverySettings] = useState({
    delivery_fee: 250,
    extra_item_delivery_fee: 100,
    free_delivery_threshold: 0
  });
  const [storeInfo, setStoreInfo] = useState({ storeName: 'LUGHMANI PERFUME' });

  const isHome = location.pathname === '/';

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

      {/* Main 3-Column Gucci Flagship Navigation */}
      <nav className="gucci-nav">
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
          <NavLink to="/track-order">Track Order</NavLink>
          <NavLink to="/reviews">Reviews</NavLink>
          <NavLink to="/contact">Contact</NavLink>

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
    </header>
  );
}
