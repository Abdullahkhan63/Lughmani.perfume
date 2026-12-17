import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';

const DEFAULT_SHIPPING_RETURNS = `Shipping Policy
We provide reliable delivery services nationwide across Pakistan.
- Cash on Delivery (COD) available nationwide.
- Delivery typically takes 2–5 business days.

Refund & Return Policy
We do not accept returns based on personal preference (e.g., fragrance like/dislike).
- Returns are only accepted in cases of defective, damaged, or incorrect items, subject to verification and approval.
- Please contact our support team within 48 hours of receiving your parcel with unboxing proof.`;

function deriveGender(categoryName) {
  if (!categoryName) return 'Unisex';
  const lower = categoryName.toLowerCase();
  if (lower.includes('women') || lower.includes('female') || lower.includes('her')) return 'Women';
  if (lower.includes('men') || lower.includes('male') || lower.includes('him')) return 'Men';
  if (lower.includes('unisex')) return 'Unisex';
  return categoryName;
}

function renderPolicyBlocks(text) {
  const lines = String(text || '').split(/\r?\n/);
  const elements = [];
  let bullets = [];

  const flushBullets = (keyPrefix) => {
    if (bullets.length > 0) {
      elements.push(
        <ul key={`${keyPrefix}-ul`} className="pdp-policy-list">
          {bullets.map((b, idx) => (
            <li key={idx}>{b}</li>
          ))}
        </ul>
      );
      bullets = [];
    }
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushBullets(`empty-${idx}`);
      return;
    }
    if (line.startsWith('- ') || line.startsWith('• ')) {
      bullets.push(line.slice(2).trim());
      return;
    }
    flushBullets(`line-${idx}`);
    // Treat short title-like lines (e.g. "Shipping Policy", "Refund & Return Policy") as subheadings
    const isHeading = line.length <= 48 && !line.endsWith('.') && !line.includes(':');
    if (isHeading) {
      elements.push(
        <h4 key={`h-${idx}`} className="pdp-policy-heading">{line}</h4>
      );
    } else {
      elements.push(
        <p key={`p-${idx}`} className="pdp-policy-text">{line}</p>
      );
    }
  });

  flushBullets('end');
  return elements;
}

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [globalShippingPolicy, setGlobalShippingPolicy] = useState(DEFAULT_SHIPPING_RETURNS);

  useEffect(() => {
    fetch('/api/settings/shipping-returns')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.content !== undefined) {
          setGlobalShippingPolicy(data.content);
        }
      })
      .catch(() => {});
  }, []);

  const [selectedVariant, setSelectedVariant] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [detailZoom, setDetailZoom] = useState({ active: false, origin: '50% 50%' });

  // Accordion open states (Description open by default; Inspired By, Fragrance Notes & Shipping slide open smoothly on click)
  const [openSections, setOpenSections] = useState({
    description: true,
    inspired: false,
    notes: false,
    shipping: false
  });

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    window.scrollTo(0, 0);
    setLoading(true);
    fetch(`/api/products/${id}`)
      .then((res) => res.json())
      .then((data) => {
        setProduct(data);
        if (data.variants && data.variants.length > 0) {
          setSelectedVariant(data.variants[0]);
        } else {
          setSelectedVariant({
            id: null,
            variant_name: '100ml',
            variant_price: data.sale_price || data.price
          });
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error fetching product:', err);
        setLoading(false);
      });
  }, [id]);

  const buildCartPayload = () => {
    const v = selectedVariant || {
      id: null,
      variant_name: '100ml',
      variant_price: product.sale_price || product.price
    };
    return {
      variant: v,
      meta: {
        product_name: product.name,
        image_url: product.image_url,
        variant_name: v.variant_name,
        variant_price: v.variant_price
      }
    };
  };

  const handleAddToCart = () => {
    if (!product) return;
    const { variant, meta } = buildCartPayload();
    addToCart(product.id, variant.id, quantity, meta);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2200);
  };

  const handleBuyItNow = () => {
    if (!product) return;
    const { variant, meta } = buildCartPayload();
    addToCart(product.id, variant.id, quantity, meta);
    navigate('/checkout');
  };

  if (loading) return <div className="spinner" style={{ marginTop: '120px' }}></div>;
  if (!product || product.error) {
    return (
      <div className="container" style={{ marginTop: '140px', marginBottom: '80px', textAlign: 'center' }}>
        <h2 style={{ fontFamily: 'var(--font-serif)', marginBottom: '12px' }}>Perfume Not Found</h2>
        <Link to="/products" className="btn-gold">Back to Collection</Link>
      </div>
    );
  }

  const basePrice = parseFloat(product.price || 0);
  const salePrice = product.sale_price ? parseFloat(product.sale_price) : null;
  const currentPrice = selectedVariant
    ? parseFloat(selectedVariant.variant_price || salePrice || basePrice)
    : (salePrice || basePrice);
  const hasSale = !selectedVariant?.id && salePrice && salePrice < basePrice;

  const hasDescription = Boolean(product.description && product.description.trim());
  // Inspired By:
  // - empty string '' (explicitly deleted/cleared by Admin) -> hide section
  // - non-empty string -> show Admin's perfume name
  // - null / undefined (never edited yet) -> show default label until Admin edits or deletes
  const showInspiredBy = product.inspired_by !== '';
  const hasInspiredBy = Boolean(product.inspired_by && product.inspired_by.trim());
  const hasStructuredNotes = Boolean(
    (product.top_notes && product.top_notes.trim()) ||
    (product.middle_notes && product.middle_notes.trim()) ||
    (product.base_notes && product.base_notes.trim())
  );
  const hasLegacyNotes = !hasStructuredNotes && Boolean(product.scent_notes && product.scent_notes.trim());
  const hasFragranceNotes = hasStructuredNotes || hasLegacyNotes;

  // Shipping & Returns:
  // - null / undefined (no per-product override) -> use Admin's Global Shipping & Returns Policy from Settings
  // - empty string '' (admin explicitly deleted/cleared for this product) -> hide section
  // - non-empty string -> show per-product custom Shipping & Returns
  const resolvedShippingReturns =
    product.shipping_returns === null || product.shipping_returns === undefined
      ? globalShippingPolicy
      : product.shipping_returns;
  const hasShippingReturns = Boolean(resolvedShippingReturns && resolvedShippingReturns.trim());

  const genderLabel = deriveGender(product.category_name);
  const sizeLabel = selectedVariant?.variant_name || '100ml';
  const fragranceType = product.fragrance_category && product.fragrance_category.trim()
    ? product.fragrance_category
    : 'Extrait de Parfum (EDP)';

  return (
    <div className="product-detail pdp-page">
      <div className="container pdp-container">
        <div className="pdp-grid">

          {/* LEFT: Studio Perfume Image with Crisp HD Hover Zoom */}
          <div className="pdp-media-col">
            <div
              className="pdp-image-stage hd-detail-zoom-wrap"
              onMouseEnter={() => setDetailZoom((z) => ({ ...z, active: true }))}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
                const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
                setDetailZoom({ active: true, origin: `${x.toFixed(1)}% ${y.toFixed(1)}%` });
              }}
              onMouseLeave={() => setDetailZoom({ active: false, origin: '50% 50%' })}
            >
              {product.image_url ? (
                <img
                  src={product.image_url}
                  alt={product.name}
                  decoding="async"
                  className="hd-zoom-img pdp-main-img"
                  style={{
                    transformOrigin: detailZoom.origin,
                    transform: detailZoom.active ? 'scale(1.45)' : 'scale(1)'
                  }}
                />
              ) : (
                <div className="placeholder-img">L</div>
              )}
            </div>
          </div>

          {/* RIGHT: Editorial Luxury Details & Accordions */}
          <div className="pdp-info-col">
            <div className="pdp-brand-eyebrow">
              {(product.brand || 'LUGHMANI PERFUME').toUpperCase()}
            </div>

            <h1 className="pdp-title">{product.name}</h1>

            <div className="pdp-price-row">
              <span className="pdp-price">
                Rs.{currentPrice.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              {hasSale && (
                <span className="pdp-price-compare">
                  Rs.{basePrice.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              )}
            </div>

            {/* Clean Metadata Stack */}
            <div className="pdp-meta-stack">
              <div>{fragranceType}</div>
              <div>Gender : {genderLabel}</div>
              <div>Size : {sizeLabel}</div>
            </div>

            {/* Size Variants (if configured by Admin) */}
            {product.variants && product.variants.length > 0 && (
              <div className="pdp-variants">
                <div className="pdp-variants-list">
                  {product.variants.map((variant) => (
                    <button
                      key={variant.id}
                      type="button"
                      className={`pdp-variant-pill ${selectedVariant?.id === variant.id ? 'active' : ''}`}
                      onClick={() => setSelectedVariant(variant)}
                    >
                      {variant.variant_name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity & Purchase Controls */}
            <div className="pdp-qty-label">Quantity:</div>

            <div className="pdp-action-row">
              <div className="pdp-qty-stepper">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                >
                  &minus;
                </button>
                <span className="pdp-qty-val">{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity(quantity + 1)}
                >
                  +
                </button>
              </div>

              <button
                type="button"
                className={`pdp-btn-add ${addedFeedback ? 'added' : ''}`}
                onClick={handleAddToCart}
              >
                {addedFeedback ? '✓ ADDED TO CART' : 'ADD TO CART'}
              </button>
            </div>

            <button
              type="button"
              className="pdp-btn-buy"
              onClick={handleBuyItNow}
            >
              BUY IT NOW
            </button>

            {/* Smooth-Slide Collapsible Accordions: Inspired By, Description, Fragrance Notes, Shipping & Returns */}
            <div className="pdp-accordions">
              {showInspiredBy && (
                <div className={`pdp-acc-item ${openSections.inspired ? 'open' : ''}`}>
                  <button
                    type="button"
                    className="pdp-acc-trigger"
                    onClick={() => toggleSection('inspired')}
                    aria-expanded={openSections.inspired}
                  >
                    <span>Inspired By</span>
                    <svg className="pdp-acc-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>
                  <div className="pdp-acc-panel" aria-hidden={!openSections.inspired}>
                    <div className="pdp-acc-panel-inner">
                      <div className="pdp-acc-body">
                        <div className="pdp-note-line">
                          {hasInspiredBy ? product.inspired_by : 'Lughmani Signature Creation'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {hasDescription && (
                <div className={`pdp-acc-item ${openSections.description ? 'open' : ''}`}>
                  <button
                    type="button"
                    className="pdp-acc-trigger"
                    onClick={() => toggleSection('description')}
                    aria-expanded={openSections.description}
                  >
                    <span>Description</span>
                    <svg className="pdp-acc-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>
                  <div className="pdp-acc-panel" aria-hidden={!openSections.description}>
                    <div className="pdp-acc-panel-inner">
                      <div className="pdp-acc-body">
                        <p className="pdp-acc-paragraph">{product.description}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {hasFragranceNotes && (
                <div className={`pdp-acc-item ${openSections.notes ? 'open' : ''}`}>
                  <button
                    type="button"
                    className="pdp-acc-trigger"
                    onClick={() => toggleSection('notes')}
                    aria-expanded={openSections.notes}
                  >
                    <span>Fragrance Notes</span>
                    <svg className="pdp-acc-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>
                  <div className="pdp-acc-panel" aria-hidden={!openSections.notes}>
                    <div className="pdp-acc-panel-inner">
                      <div className="pdp-acc-body">
                        {hasStructuredNotes ? (
                          <div className="pdp-notes-list">
                            {product.top_notes && product.top_notes.trim() && (
                              <div className="pdp-note-line">
                                <span className="pdp-note-label">Top Notes :</span> {product.top_notes}
                              </div>
                            )}
                            {product.middle_notes && product.middle_notes.trim() && (
                              <div className="pdp-note-line">
                                <span className="pdp-note-label">Middle Notes :</span> {product.middle_notes}
                              </div>
                            )}
                            {product.base_notes && product.base_notes.trim() && (
                              <div className="pdp-note-line">
                                <span className="pdp-note-label">Base Notes :</span> {product.base_notes}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="pdp-notes-list">
                            <div className="pdp-note-line">
                              <span className="pdp-note-label">Signature Notes :</span> {product.scent_notes}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {hasShippingReturns && (
                <div className={`pdp-acc-item ${openSections.shipping ? 'open' : ''}`}>
                  <button
                    type="button"
                    className="pdp-acc-trigger"
                    onClick={() => toggleSection('shipping')}
                    aria-expanded={openSections.shipping}
                  >
                    <span>Shipping &amp; Returns</span>
                    <svg className="pdp-acc-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>
                  <div className="pdp-acc-panel" aria-hidden={!openSections.shipping}>
                    <div className="pdp-acc-panel-inner">
                      <div className="pdp-acc-body">
                        {renderPolicyBlocks(resolvedShippingReturns)}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
