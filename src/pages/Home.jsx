import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import HeroSection from '../components/HeroSection';
import ProductCard from '../components/ProductCard';
import { useCart } from '../context/CartContext';

export default function Home() {
  const readCache = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };

  const [featuredProducts, setFeaturedProducts] = useState(() => readCache('lp_cache_featured_v1', []));
  const [allProducts, setAllProducts] = useState(() => readCache('lp_cache_products_v1', []));
  const [categories, setCategories] = useState(() => readCache('lp_cache_categories_v1', []));
  const [editorialBanners, setEditorialBanners] = useState(() =>
    readCache('lp_cache_editorial_banners_v1', [
      {
        id: 'banner-1',
        kicker: 'WOODY • AMBER • OUD',
        title: 'Gentlemen’s Reserve',
        link_text: 'Shop Collection →',
        link: '/products?category=1',
        image_url: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=1000&q=80'
      },
      {
        id: 'banner-2',
        kicker: 'ROSE • JASMINE • MUSK',
        title: 'Botanical Elegance',
        link_text: 'Shop Collection →',
        link: '/products?category=2',
        image_url: 'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=1000&q=80'
      }
    ])
  );
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [loading, setLoading] = useState(() => readCache('lp_cache_featured_v1', []).length === 0 && readCache('lp_cache_products_v1', []).length === 0);
  const [deliverySettings, setDeliverySettings] = useState(null);

  // Olfactory Architecture Layers State (Admin CRUD)
  const [olfactoryConfig, setOlfactoryConfig] = useState({
    enabled: true,
    kicker: 'THE OLFACTORY ARCHITECTURE',
    title: 'Crafted in Three Harmonious Layers',
    cards: [
      {
        id: 'layer-1',
        step: 'TOP NOTES • 0–30 MIN',
        title: 'Calabrian Bergamot & Saffron',
        description: 'A radiant, luminous opening of hand-harvested citrus zest kissed with warm Kashmiri saffron threads.',
        featured: false
      },
      {
        id: 'layer-2',
        step: 'HEART NOTES • 1–6 HRS',
        title: 'Damask Rose & White Jasmine',
        description: 'Velvety floral opulence at the soul of every bottle, balancing sensual warmth with crisp botanical clarity.',
        featured: true
      },
      {
        id: 'layer-3',
        step: 'BASE NOTES • 6–16 HRS',
        title: 'Cambodian Oud & Smoked Amber',
        description: 'Deep resinous woods, golden ambergris, and creamy sandalwood that linger effortlessly on skin and silk.',
        featured: false
      }
    ]
  });

  // Fragrance Finder Quiz State (Admin-configurable)
  const [scentFinderConfig, setScentFinderConfig] = useState({
    enabled: true,
    kicker: 'PERSONALIZED CONSULTATION',
    title: 'Find Your Signature Scent',
    subtitle: 'Select your preference and olfactory mood for a curated recommendation from our atelier.',
    q1_label: '01. COLLECTION PROFILE',
    q1_options: [
      { id: 'men', label: 'Gentlemen' },
      { id: 'women', label: 'Ladies' },
      { id: 'unisex', label: 'Unisex' }
    ],
    q2_label: '02. OLFACTORY FAMILY',
    q2_options: [
      { id: 'amber', label: 'Warm Amber & Saffron' },
      { id: 'musk', label: 'Deep Musk & Leather' },
      { id: 'floral', label: 'Dewy Rose & Jasmine' }
    ],
    result_kicker: 'CURATED FOR YOU',
    default_product_id: ''
  });
  const [quizGender, setQuizGender] = useState('all');
  const [quizVibe, setQuizVibe] = useState('all');
  const [quizMatchedProduct, setQuizMatchedProduct] = useState(null);

  // VIP Club Discount State (Admin-controlled)
  const [vipEmail, setVipEmail] = useState('');
  const [vipClaimed, setVipClaimed] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const { addToCart } = useCart();
  const navigate = useNavigate();

  // Scroll-triggered 3D section reveal animations
  useEffect(() => {
    const sections = document.querySelectorAll('.reveal-3d');
    if (!sections.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
          }
        });
      },
      { threshold: 0.12 }
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, [loading]);

  useEffect(() => {
    fetch('/api/products/featured')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setFeaturedProducts(data);
          try { localStorage.setItem('lp_cache_featured_v1', JSON.stringify(data)); } catch {}
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));

    fetch('/api/products')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setAllProducts(data);
          try { localStorage.setItem('lp_cache_products_v1', JSON.stringify(data)); } catch {}
          if (data.length > 0) setQuizMatchedProduct(data[0]);
          setLoading(false);
        }
      })
      .catch(() => {});

    fetch('/api/categories')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setCategories(data);
          try { localStorage.setItem('lp_cache_categories_v1', JSON.stringify(data)); } catch {}
        }
      })
      .catch(() => {});

    fetch('/api/settings/delivery')
      .then(res => res.json())
      .then(data => { if (data) setDeliverySettings(data); })
      .catch(() => {});

    fetch('/api/settings/scent-finder')
      .then(res => res.json())
      .then(data => { if (data) setScentFinderConfig(prev => ({ ...prev, ...data })); })
      .catch(() => {});

    fetch('/api/settings/olfactory-layers')
      .then(res => res.json())
      .then(data => { if (data) setOlfactoryConfig(prev => ({ ...prev, ...data })); })
      .catch(() => {});

    fetch('/api/settings/editorial-banners')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setEditorialBanners(data);
          try { localStorage.setItem('lp_cache_editorial_banners_v1', JSON.stringify(data)); } catch {}
        }
      })
      .catch(() => {});
  }, []);

  // Apply Admin's default curated perfume if set
  useEffect(() => {
    if (allProducts.length > 0 && scentFinderConfig.default_product_id) {
      const found = allProducts.find(p => String(p.id) === String(scentFinderConfig.default_product_id));
      if (found) setQuizMatchedProduct(found);
    }
  }, [allProducts, scentFinderConfig.default_product_id]);

  const displayedProducts = selectedCategory === 'all'
    ? featuredProducts
    : allProducts.filter(p => String(p.category_id) === String(selectedCategory));

  const spotlightProduct = featuredProducts[0] || allProducts[0] || null;

  const handleFindScent = (gender, vibe) => {
    setQuizGender(gender);
    setQuizVibe(vibe);

    if (allProducts.length === 0) return;

    // 1. First check Admin's explicitly assigned perfume for this mood
    const assignedId = scentFinderConfig.mood_products?.[vibe] || scentFinderConfig.default_product_id;
    if (assignedId) {
      const adminPicked = allProducts.find(p => String(p.id) === String(assignedId));
      if (adminPicked) {
        setQuizMatchedProduct(adminPicked);
        return;
      }
    }

    // 2. Fallback to category/mood match if admin hasn't assigned one yet
    let matched = allProducts.find(p => {
      const matchGender = gender === 'all' ||
        (gender === 'men' && (p.category_name?.toLowerCase().includes('men') || p.category_id === 1)) ||
        (gender === 'women' && (p.category_name?.toLowerCase().includes('women') || p.category_id === 2)) ||
        (gender === 'unisex' && (p.category_name?.toLowerCase().includes('unisex') || p.category_id === 3));

      const matchVibe = vibe === 'all' ||
        (vibe === 'amber' && (p.description?.toLowerCase().includes('amber') || p.description?.toLowerCase().includes('warm') || p.name.includes('MONARCH'))) ||
        (vibe === 'musk' && (p.description?.toLowerCase().includes('musk') || p.name.includes('Musk'))) ||
        (vibe === 'floral' && (p.description?.toLowerCase().includes('rose') || p.description?.toLowerCase().includes('floral') || p.category_name?.toLowerCase().includes('women')));

      return matchGender && matchVibe;
    });

    if (!matched) {
      matched = allProducts[0];
    }
    setQuizMatchedProduct(matched);
  };

  const handleClaimDiscount = (e) => {
    e.preventDefault();
    if (!vipEmail.trim()) return;
    setVipClaimed(true);
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(deliverySettings?.discount_code || 'LUGHMANI10');
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const deliveryFee = deliverySettings ? parseFloat(deliverySettings.delivery_fee) : 250;
  const extraItemFee = deliverySettings && deliverySettings.extra_item_delivery_fee !== undefined
    ? parseFloat(deliverySettings.extra_item_delivery_fee)
    : 100;

  return (
    <div className="home-page gucci-home">
      {/* ─── 1. ROSIN 5-SECOND AUTO-ROTATING EDITORIAL HERO SLIDER ─── */}
      <HeroSection />

      {/* ─── LUXURY HAUTE-PARFUMERIE MARQUEE RIBBON ─── */}
      <div className="lux-marquee-bar" aria-hidden="true">
        <div className="lux-marquee-track">
          {[0, 1].map((dup) => (
            <div key={dup} className="lux-marquee-group">
              <span>✦ EXTRAIT DE PARFUM</span>
              <span>✦ HANDCRAFTED IN SMALL BATCHES</span>
              <span>✦ RARE ORIENTAL OUD &amp; BOTANICALS</span>
              <span>✦ 12–16 HOURS SKIN LONGEVITY</span>
              <span>✦ SIGNATURE LUXURY PACKAGING</span>
              <span>✦ NATIONWIDE CASH ON DELIVERY</span>
            </div>
          ))}
        </div>
      </div>

      {/* ─── 2. ROSIN EDITORIAL CATEGORY BANNERS (Admin Full CRUD) ─── */}
      {editorialBanners.length > 0 && (
        <section className="rosin-dual-banners reveal-3d">
          <div className="container">
            <div
              className="rosin-dual-grid"
              style={
                editorialBanners.length === 1
                  ? { gridTemplateColumns: '1fr' }
                  : editorialBanners.length >= 3
                    ? { gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))' }
                    : undefined
              }
            >
              {editorialBanners.map((banner) => {
                const href = banner.link || '/products';
                const isExternal = /^https?:\/\//i.test(href);
                const handleBannerClick = () => {
                  if (isExternal) {
                    window.open(href, '_blank', 'noopener,noreferrer');
                  } else {
                    navigate(href);
                  }
                };
                return (
                  <div key={banner.id} className="rosin-banner-card" onClick={handleBannerClick}>
                    <img
                      src={banner.image_url}
                      alt={banner.title || 'Lughmani Collection'}
                      loading="lazy"
                      decoding="async"
                    />
                    <div className="rosin-banner-overlay" />
                    <div className="rosin-banner-text">
                      {banner.kicker && <span className="rosin-banner-kicker">{banner.kicker}</span>}
                      <h3>{banner.title}</h3>
                      {banner.link_text && <span className="rosin-banner-link">{banner.link_text}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ─── 3. ROSIN OLFACTORY SCENT NOTE PYRAMID (Admin Full CRUD) ─── */}
      {olfactoryConfig.enabled !== false && (olfactoryConfig.cards || []).length > 0 && (
        <section className="rosin-pyramid-section reveal-3d">
          <div className="container">
            <div className="gucci-section-header" style={{ marginBottom: '48px' }}>
              <span className="gucci-kicker">{olfactoryConfig.kicker || 'THE OLFACTORY ARCHITECTURE'}</span>
              <h2 className="gucci-section-title">{olfactoryConfig.title || 'Crafted in Three Harmonious Layers'}</h2>
            </div>

            <div
              className="rosin-pyramid-grid"
              style={{ gridTemplateColumns: `repeat(auto-fit, minmax(260px, 1fr))` }}
            >
              {(olfactoryConfig.cards || []).map((card) => (
                <div key={card.id} className={`rosin-note-card ${card.featured ? 'featured' : ''}`}>
                  <span className="rosin-note-step">{card.step}</span>
                  <h4>{card.title}</h4>
                  <p>{card.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ─── 4. THE COLLECTION — MINIMALIST STUDIO GRID ─── */}
      <section className="gucci-collection-section">
        <div className="container">
          <div className="gucci-section-header">
            <span className="gucci-kicker">THE FRAGRANCE LINEUP</span>
            <h2 className="gucci-section-title">Explore the Collection</h2>
          </div>

          {/* Minimalist Underlined Editorial Filter Tabs */}
          <div className="gucci-filter-tabs">
            <button
              className={`gucci-filter-tab ${selectedCategory === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedCategory('all')}
            >
              Signature Selection
            </button>
            {categories.map(c => (
              <button
                key={c.id}
                className={`gucci-filter-tab ${selectedCategory === String(c.id) ? 'active' : ''}`}
                onClick={() => setSelectedCategory(String(c.id))}
              >
                {c.name}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="spinner"></div>
          ) : displayedProducts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-muted)' }}>
              No fragrances found in this collection yet.
            </div>
          ) : (
            <div className="products-grid gucci-grid">
              {displayedProducts.slice(0, 8).map(product => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          <div style={{ textAlign: 'center', marginTop: '52px' }}>
            <Link to="/products" className="btn-gucci-dark-outline">
              Discover All Fragrances
            </Link>
          </div>
        </div>
      </section>

      {/* ─── 4. ASYMMETRICAL 50/50 EDITORIAL CAMPAIGN SPLIT ─── */}
      {spotlightProduct && (
        <section className="gucci-split-section reveal-3d">
          <div className="container">
            <div className="gucci-split-grid">
              <div className="gucci-split-media float-3d-frame" onClick={() => navigate(`/product/${spotlightProduct.id}`)}>
                {spotlightProduct.image_url ? (
                  <img src={spotlightProduct.image_url} alt={spotlightProduct.name} />
                ) : (
                  <div className="placeholder-img" style={{ minHeight: '520px' }}>L</div>
                )}
              </div>
              <div className="gucci-split-content">
                <span className="gucci-kicker">FEATURED EDITION</span>
                <h2 className="gucci-split-title">{spotlightProduct.name}</h2>
                <p className="gucci-split-desc">
                  {spotlightProduct.description ||
                    'An opulent floral-oriental harmony blending luminous bergamot, velvet rose petals, and rich smoked amberwood for extraordinary sillage.'}
                </p>

                <div className="gucci-notes-strip">
                  <div className="gucci-note-item">
                    <span className="note-label">CONCENTRATION</span>
                    <span className="note-value">Extrait de Parfum</span>
                  </div>
                  <div className="gucci-note-item">
                    <span className="note-label">LONGEVITY</span>
                    <span className="note-value">12 – 16 Hours</span>
                  </div>
                  <div className="gucci-note-item">
                    <span className="note-label">PRICE</span>
                    <span className="note-value">PKR {parseFloat(spotlightProduct.price).toLocaleString()}</span>
                  </div>
                </div>

                <div className="gucci-split-actions">
                  <button
                    type="button"
                    className="btn-gucci-dark"
                    onClick={() =>
                      addToCart(spotlightProduct.id, null, 1, {
                        product_name: spotlightProduct.name,
                        image_url: spotlightProduct.image_url,
                        variant_name: 'Standard (100ml)',
                        variant_price: spotlightProduct.price
                      })
                    }
                  >
                    Add to Bag
                  </button>
                  <Link to={`/product/${spotlightProduct.id}`} className="btn-gucci-dark-outline">
                    View Details
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ─── 5. SCENT CONCIERGE / FRAGRANCE FINDER (Admin-Editable) ─── */}
      {scentFinderConfig.enabled !== false && (
        <section className="gucci-concierge-section reveal-3d">
          <div className="container">
            <div className="gucci-concierge-box">
              <div className="gucci-section-header" style={{ marginBottom: '40px' }}>
                <span className="gucci-kicker">{scentFinderConfig.kicker || 'PERSONALIZED CONSULTATION'}</span>
                <h2 className="gucci-section-title">{scentFinderConfig.title || 'Find Your Signature Scent'}</h2>
                <p className="gucci-editorial-copy" style={{ maxWidth: '540px', margin: '10px auto 0' }}>
                  {scentFinderConfig.subtitle || 'Select your preference and olfactory mood for a curated recommendation from our atelier.'}
                </p>
              </div>

              <div className="gucci-quiz-grid">
                <div className="gucci-quiz-questions">
                  <div className="gucci-quiz-group">
                    <label className="gucci-quiz-label">{scentFinderConfig.q1_label || '01. COLLECTION PROFILE'}</label>
                    <div className="gucci-quiz-options">
                      {(scentFinderConfig.q1_options || []).map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleFindScent(opt.id, quizVibe)}
                          className={`gucci-quiz-pill ${quizGender === opt.id ? 'selected' : ''}`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="gucci-quiz-group">
                    <label className="gucci-quiz-label">{scentFinderConfig.q2_label || '02. OLFACTORY FAMILY'}</label>
                    <div className="gucci-quiz-options">
                      {(scentFinderConfig.q2_options || []).map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleFindScent(quizGender, opt.id)}
                          className={`gucci-quiz-pill ${quizVibe === opt.id ? 'selected' : ''}`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {quizMatchedProduct && (
                  <div className="gucci-quiz-result">
                    <div className="gucci-quiz-result-img">
                      {quizMatchedProduct.image_url ? (
                        <img src={quizMatchedProduct.image_url} alt={quizMatchedProduct.name} />
                      ) : (
                        <div className="placeholder-img">L</div>
                      )}
                    </div>
                    <div className="gucci-quiz-result-info">
                      <span className="gucci-kicker" style={{ marginBottom: '6px' }}>{scentFinderConfig.result_kicker || 'CURATED FOR YOU'}</span>
                      <h3 className="gucci-quiz-result-name">{quizMatchedProduct.name}</h3>
                      <div className="gucci-quiz-result-price">
                        PKR {parseFloat(quizMatchedProduct.price).toLocaleString()}
                      </div>
                      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '14px' }}>
                        <button
                          type="button"
                          className="btn-gucci-dark"
                          style={{ padding: '11px 20px', fontSize: '0.72rem' }}
                          onClick={() =>
                            addToCart(quizMatchedProduct.id, null, 1, {
                              product_name: quizMatchedProduct.name,
                              image_url: quizMatchedProduct.image_url,
                              variant_price: quizMatchedProduct.price
                            })
                          }
                        >
                          Add to Bag
                        </button>
                        <button
                          type="button"
                          className="btn-gucci-dark-outline"
                          style={{ padding: '11px 18px', fontSize: '0.72rem' }}
                          onClick={() => navigate(`/product/${quizMatchedProduct.id}`)}
                        >
                          Explore
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ─── 6. HOUSE SERVICES & CONCIERGE PILLARS (Gucci Signature Services) ─── */}
      <section className="gucci-services-section reveal-3d">
        <div className="container">
          <div className="gucci-section-header" style={{ marginBottom: '48px' }}>
            <span className="gucci-kicker">LUGHMANI SERVICES</span>
            <h2 className="gucci-section-title">The Atelier Promise</h2>
          </div>

          <div className="gucci-services-grid">
            <div className="gucci-service-card">
              <div className="gucci-service-num">01</div>
              <h4>Extrait de Parfum</h4>
              <p>Pure 30%–35% oil concentration engineered for 12–16 hours of refined sillage.</p>
            </div>

            <div className="gucci-service-card">
              <div className="gucci-service-num">02</div>
              <h4>Signature Packaging</h4>
              <p>Presented in our signature house flacon with protective luxury gift boxing.</p>
            </div>

            <div className="gucci-service-card">
              <div className="gucci-service-num">03</div>
              <h4>Nationwide Delivery</h4>
              <p>
                {deliveryFee === 0 && extraItemFee === 0
                  ? 'Complimentary shipping across Pakistan'
                  : `PKR ${deliveryFee.toLocaleString()} for 1st perfume (+PKR ${extraItemFee.toLocaleString()} per extra)`}
                {' • '}{deliverySettings?.estimated_delivery_days || '2-4 Business Days'}.
              </p>
            </div>

            <div className="gucci-service-card">
              <div className="gucci-service-num">04</div>
              <h4>Cash on Delivery</h4>
              <p>Receive and inspect your parcel at your doorstep with effortless COD payment.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 7. CLIENT REFLECTIONS (EDITORIAL REVIEWS) ─── */}
      <section className="gucci-reviews-section reveal-3d">
        <div className="container">
          <div className="gucci-section-header" style={{ marginBottom: '48px' }}>
            <span className="gucci-kicker">CLIENT IMPRESSIONS — 4.9 / 5.0</span>
            <h2 className="gucci-section-title">Words from Our Patrons</h2>
          </div>

          <div className="gucci-reviews-grid">
            {[
              {
                name: 'Hamza Rehman',
                city: 'Lahore',
                perfume: 'MONARCH',
                text: 'Easily one of the finest fragrances crafted in Pakistan. The amber and oud transition effortlessly into a warm saffron base.'
              },
              {
                name: 'Aiman Khan',
                city: 'Karachi',
                perfume: 'Rose Élégance',
                text: 'Fresh, regal, and dewy. Completely authentic botanical depth with an ultra-fine atomiser mist.'
              },
              {
                name: 'Bilal Murtaza',
                city: 'Islamabad',
                perfume: 'Midnight Musk',
                text: 'Extraordinary projection for hours and lingers delicately on fabric for days. Museum-grade presentation.'
              }
            ].map((review, i) => (
              <div key={i} className="gucci-review-card">
                <div className="gucci-review-stars">★★★★★</div>
                <p className="gucci-review-quote">“{review.text}”</p>
                <div className="gucci-review-meta">
                  <strong>{review.name}</strong>
                  <span>{review.city} • {review.perfume}</span>
                </div>
              </div>
            ))}
          </div>

          <div style={{ textAlign: 'center', marginTop: '40px' }}>
            <Link to="/reviews" className="btn-gucci-dark-outline">
              Read All Reviews
            </Link>
          </div>
        </div>
      </section>

      {/* ─── 8. ADMIN-CONTROLLED OPTIONAL OFFER BANNER ─── */}
      {deliverySettings?.discount_enabled && (
        <section className="gucci-offer-section">
          <div className="container">
            <div className="gucci-offer-box">
              <span className="gucci-kicker" style={{ color: '#D4B475' }}>EXCLUSIVE INVITATION</span>
              <h2 className="gucci-offer-title">
                {deliverySettings.discount_title || `Enjoy ${deliverySettings.discount_percentage || 10}% Off Your First Flacon`}
              </h2>
              <p className="gucci-offer-subtitle">
                {deliverySettings.discount_subtitle || 'Join the Lughmani Fragrance Circle for early access to limited seasonal editions.'}
              </p>

              {!vipClaimed ? (
                <form onSubmit={handleClaimDiscount} className="gucci-offer-form">
                  <input
                    type="email"
                    placeholder="ENTER YOUR EMAIL ADDRESS"
                    value={vipEmail}
                    onChange={(e) => setVipEmail(e.target.value)}
                    required
                  />
                  <button type="submit" className="btn-gucci-white">
                    Unlock {deliverySettings.discount_percentage || 10}% Off
                  </button>
                </form>
              ) : (
                <div className="gucci-offer-code-box">
                  <div>
                    <div style={{ fontSize: '0.7rem', letterSpacing: '0.16em', opacity: 0.75 }}>YOUR EXCLUSIVE CODE</div>
                    <div style={{ fontSize: '1.35rem', fontFamily: 'var(--font-heading)', letterSpacing: '0.2em', color: '#D4B475' }}>
                      {deliverySettings.discount_code || 'LUGHMANI10'}
                    </div>
                  </div>
                  <button onClick={handleCopyCode} className="btn-gucci-white" style={{ padding: '10px 18px' }}>
                    {copiedCode ? '✓ Copied' : 'Copy Code'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
