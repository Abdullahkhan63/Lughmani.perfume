import React, { useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryId = searchParams.get('category') || '';

  const readCache = (key) => {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const [allProducts, setAllProducts] = useState(() => readCache('lp_cache_products_v1'));
  const [categories, setCategories] = useState(() => readCache('lp_cache_categories_v1'));
  const [loading, setLoading] = useState(() => readCache('lp_cache_products_v1').length === 0);

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState('default');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/categories').then(res => res.json()),
      fetch('/api/products').then(res => res.json())
    ])
      .then(([cats, prods]) => {
        if (Array.isArray(cats)) {
          setCategories(cats);
          try { localStorage.setItem('lp_cache_categories_v1', JSON.stringify(cats)); } catch {}
        }
        if (Array.isArray(prods)) {
          setAllProducts(prods);
          try { localStorage.setItem('lp_cache_products_v1', JSON.stringify(prods)); } catch {}
        }
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  // Highest price in catalog for range slider ceiling
  const catalogMaxPrice = useMemo(() => {
    if (allProducts.length === 0) return 15000;
    const maxVal = Math.max(...allProducts.map(p => parseFloat(p.price) || 0));
    return Math.max(1000, Math.ceil(maxVal / 500) * 500);
  }, [allProducts]);

  // Filtered & sorted products
  const filteredProducts = useMemo(() => {
    let list = [...allProducts];

    if (categoryId) {
      list = list.filter(p => String(p.category_id) === String(categoryId));
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        p =>
          (p.name || '').toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.category_name || '').toLowerCase().includes(q)
      );
    }

    const minVal = minPrice !== '' ? parseFloat(minPrice) : null;
    const maxVal = maxPrice !== '' ? parseFloat(maxPrice) : null;

    if (minVal !== null && !isNaN(minVal)) {
      list = list.filter(p => (parseFloat(p.price) || 0) >= minVal);
    }
    if (maxVal !== null && !isNaN(maxVal)) {
      list = list.filter(p => (parseFloat(p.price) || 0) <= maxVal);
    }

    if (sortBy === 'price-asc') {
      list.sort((a, b) => (parseFloat(a.price) || 0) - (parseFloat(b.price) || 0));
    } else if (sortBy === 'price-desc') {
      list.sort((a, b) => (parseFloat(b.price) || 0) - (parseFloat(a.price) || 0));
    } else if (sortBy === 'name-asc') {
      list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }

    return list;
  }, [allProducts, categoryId, searchQuery, minPrice, maxPrice, sortBy]);

  const handleSelectCategory = (id) => {
    if (id) {
      setSearchParams({ category: String(id) });
    } else {
      setSearchParams({});
    }
  };

  const handleResetFilters = () => {
    setSearchParams({});
    setSearchQuery('');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('default');
  };

  const hasActiveFilters = Boolean(categoryId || searchQuery.trim() || minPrice !== '' || maxPrice !== '' || sortBy !== 'default');

  return (
    <div className="products-page rosin-catalog-page">
      <div className="container">
        <div className="rosin-catalog-header">
          <span className="gucci-kicker">LUGHMANI COLLECTION</span>
          <h1 className="gucci-section-title">Our Fragrances</h1>
          <p className="gucci-editorial-copy" style={{ marginTop: '8px' }}>
            Explore handcrafted Extrait de Parfum and pure attars tailored to your scent profile.
          </p>
        </div>

        {/* Mobile Filter Toggle */}
        <div className="rosin-mobile-filter-bar">
          <button
            type="button"
            className="btn-gucci-dark-outline"
            style={{ padding: '10px 18px', fontSize: '0.72rem' }}
            onClick={() => setMobileFilterOpen(!mobileFilterOpen)}
          >
            {mobileFilterOpen ? '✕ Hide Filters' : '☰ Filter & Price'}
          </button>
          <span className="rosin-result-count">
            {filteredProducts.length} {filteredProducts.length === 1 ? 'Fragrance' : 'Fragrances'}
          </span>
        </div>

        <div className="rosin-catalog-layout">
          {/* ─── LEFT SIDEBAR FILTER ─── */}
          <aside className={`rosin-sidebar ${mobileFilterOpen ? 'open' : ''}`}>
            <div className="rosin-sidebar-top">
              <h3>Filters</h3>
              {hasActiveFilters && (
                <button type="button" className="rosin-clear-btn" onClick={handleResetFilters}>
                  Clear All
                </button>
              )}
            </div>

            {/* Search Filter */}
            <div className="rosin-filter-block">
              <label className="rosin-filter-heading">Search</label>
              <input
                type="text"
                className="rosin-filter-input"
                placeholder="Search perfume name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {/* Categories Filter */}
            <div className="rosin-filter-block">
              <div className="rosin-filter-heading">Collections</div>
              <ul className="rosin-cat-list">
                <li>
                  <button
                    type="button"
                    className={`rosin-cat-btn ${!categoryId ? 'active' : ''}`}
                    onClick={() => handleSelectCategory('')}
                  >
                    <span>All Fragrances</span>
                    <span className="rosin-cat-count">{allProducts.length}</span>
                  </button>
                </li>
                {categories.map((cat) => {
                  const count = allProducts.filter(p => String(p.category_id) === String(cat.id)).length;
                  return (
                    <li key={cat.id}>
                      <button
                        type="button"
                        className={`rosin-cat-btn ${categoryId === String(cat.id) ? 'active' : ''}`}
                        onClick={() => handleSelectCategory(cat.id)}
                      >
                        <span>{cat.name}</span>
                        <span className="rosin-cat-count">{count}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Price Range Filter (Minimum & Maximum) */}
            <div className="rosin-filter-block">
              <div className="rosin-filter-heading">Price Range (PKR)</div>
              <div className="rosin-price-inputs">
                <div>
                  <label className="rosin-price-sublabel">Minimum</label>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    className="rosin-filter-input"
                    placeholder="0"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                  />
                </div>
                <span className="rosin-price-dash">–</span>
                <div>
                  <label className="rosin-price-sublabel">Maximum</label>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    className="rosin-filter-input"
                    placeholder={String(catalogMaxPrice)}
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                  />
                </div>
              </div>

              {/* Interactive Max Price Slider */}
              <div className="rosin-range-slider-wrap">
                <input
                  type="range"
                  min="0"
                  max={catalogMaxPrice}
                  step="100"
                  value={maxPrice === '' ? catalogMaxPrice : Math.min(catalogMaxPrice, Number(maxPrice) || 0)}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="rosin-range-slider"
                />
                <div className="rosin-range-labels">
                  <span>PKR 0</span>
                  <span>PKR {(maxPrice === '' ? catalogMaxPrice : Number(maxPrice) || 0).toLocaleString()}</span>
                </div>
              </div>

              {/* Quick Price Range Presets */}
              <div className="rosin-price-presets">
                <button
                  type="button"
                  className={`rosin-preset-chip ${minPrice === '' && maxPrice === '3000' ? 'active' : ''}`}
                  onClick={() => { setMinPrice(''); setMaxPrice('3000'); }}
                >
                  Under 3,000
                </button>
                <button
                  type="button"
                  className={`rosin-preset-chip ${minPrice === '3000' && maxPrice === '6000' ? 'active' : ''}`}
                  onClick={() => { setMinPrice('3000'); setMaxPrice('6000'); }}
                >
                  3,000 – 6,000
                </button>
                <button
                  type="button"
                  className={`rosin-preset-chip ${minPrice === '6000' && maxPrice === '' ? 'active' : ''}`}
                  onClick={() => { setMinPrice('6000'); setMaxPrice(''); }}
                >
                  6,000+
                </button>
              </div>
            </div>

            {/* Sort By */}
            <div className="rosin-filter-block" style={{ borderBottom: 'none', paddingBottom: 0 }}>
              <label className="rosin-filter-heading">Sort By</label>
              <select
                className="rosin-filter-input"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="default">Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name-asc">Name: A to Z</option>
              </select>
            </div>
          </aside>

          {/* ─── RIGHT PRODUCT GRID ─── */}
          <div className="rosin-catalog-main">
            <div className="rosin-catalog-toolbar">
              <span className="rosin-result-count">
                Showing <strong>{filteredProducts.length}</strong> of {allProducts.length} fragrances
              </span>
              {hasActiveFilters && (
                <button type="button" className="rosin-clear-btn" onClick={handleResetFilters}>
                  Reset Filters
                </button>
              )}
            </div>

            {loading ? (
              <div className="spinner"></div>
            ) : filteredProducts.length === 0 ? (
              <div className="rosin-empty-state">
                <p>No fragrances match your selected category or price range.</p>
                <button type="button" className="btn-gucci-dark" style={{ marginTop: '16px' }} onClick={handleResetFilters}>
                  Show All Fragrances
                </button>
              </div>
            ) : (
              <div className="products-grid rosin-catalog-grid">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
