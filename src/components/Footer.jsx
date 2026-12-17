import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toWhatsAppDigits(phoneStr) {
  const digits = String(phoneStr || '').replace(/\D/g, '');
  if (!digits) return '923373746373';
  if (digits.startsWith('0')) return '92' + digits.slice(1);
  return digits;
}

export default function Footer() {
  const [email, setEmail] = useState('');
  const [nlStatus, setNlStatus] = useState({ type: '', message: '' });
  const [legalModal, setLegalModal] = useState(null); // 'privacy' | 'terms' | null
  const [storeInfo, setStoreInfo] = useState({
    storeName: 'Lughmani Perfume',
    contactEmail: 'Lughmaniperfumes@gmail.com',
    phone: '0337 3746373'
  });

  useEffect(() => {
    fetch('/api/settings/store-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setStoreInfo((prev) => ({ ...prev, ...data }));
      })
      .catch(() => {});
  }, []);

  const brandWords = String(storeInfo.storeName || 'Lughmani Perfume').trim().split(/\s+/);
  const brandFirst = (brandWords[0] || 'LUGHMANI').toUpperCase();
  const brandRest = brandWords.slice(1).join(' ').toUpperCase();
  const telHref = `tel:${String(storeInfo.phone || '03373746373').replace(/\s+/g, '')}`;
  const waHref = `https://wa.me/${toWhatsAppDigits(storeInfo.phone)}`;

  const handleSubscribe = (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setNlStatus({ type: 'error', message: 'Please enter your email address.' });
      return;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      setNlStatus({ type: 'error', message: 'Please enter a valid email address.' });
      return;
    }
    setNlStatus({ type: 'success', message: 'Thank you for subscribing to Lughmani Perfume.' });
    setEmail('');
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="rosin-footer">
      <div className="rosin-footer-top-accent" />

      <div className="container">
        {/* ─── MAIN 4-COLUMN COMPACT LUXURY GRID ─── */}
        <div className="rosin-footer-grid">
          {/* SECTION 1 — Brand Identity */}
          <div className="rosin-footer-col">
            <Link to="/" className="rosin-footer-logo">
              {brandFirst} {brandRest && <span>{brandRest}</span>}
            </Link>
            <p className="rosin-footer-desc">
              Discover the art of fine perfumery. Crafted with exceptional ingredients,
              timeless elegance, and unforgettable fragrances.
            </p>
            <Link to="/products" className="rosin-footer-cta">
              Explore Our Collection
            </Link>
          </div>

          {/* SECTION 2 — Quick Links */}
          <div className="rosin-footer-col">
            <h4 className="rosin-footer-heading">Quick Links</h4>
            <ul className="rosin-footer-links rosin-footer-links-2col">
              <li><Link to="/">Home</Link></li>
              <li><Link to="/products">Shop All</Link></li>
              <li><Link to="/products?category=1">Men’s Collection</Link></li>
              <li><Link to="/products?category=2">Women’s Collection</Link></li>
              <li><Link to="/products?category=3">Unisex Collection</Link></li>
              <li><Link to="/about">About Us</Link></li>
              <li><Link to="/contact">Contact Us</Link></li>
            </ul>
          </div>

          {/* SECTION 3 — Customer Support */}
          <div className="rosin-footer-col">
            <h4 className="rosin-footer-heading">Customer Support</h4>
            <ul className="rosin-footer-support">
              <li>
                <a href={telHref} className="rosin-support-link">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  <span>{storeInfo.phone}</span>
                </a>
              </li>
              <li>
                <a href={`mailto:${storeInfo.contactEmail}`} className="rosin-support-link">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path d="M22 6l-10 7L2 6" />
                  </svg>
                  <span>{storeInfo.contactEmail}</span>
                </a>
              </li>
              <li className="rosin-footer-note">
                Nationwide Cash on Delivery across Pakistan.
              </li>
              <li>
                <Link to="/track-order" className="rosin-support-link" style={{ fontWeight: 600 }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <rect x="1" y="3" width="15" height="13" rx="1" />
                    <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                    <circle cx="5.5" cy="18.5" r="2.5" />
                    <circle cx="18.5" cy="18.5" r="2.5" />
                  </svg>
                  <span>Order Tracking &amp; My Orders</span>
                </Link>
              </li>
            </ul>

            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="rosin-whatsapp-btn"
              title={`Chat with ${storeInfo.storeName} on WhatsApp`}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z" />
              </svg>
              <span>WhatsApp Support</span>
            </a>
          </div>

          {/* SECTION 4 — Customer Engagement (Newsletter & Socials) */}
          <div className="rosin-footer-col">
            <h4 className="rosin-footer-heading">Stay Connected</h4>
            <p className="rosin-nl-tagline">A Touch of Luxury, Delivered to Your Inbox.</p>

            <form className="rosin-footer-nl-form" onSubmit={handleSubscribe} noValidate>
              <input
                type="email"
                placeholder="Your email address"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (nlStatus.message) setNlStatus({ type: '', message: '' });
                }}
                aria-label="Email address for newsletter"
              />
              <button type="submit">Subscribe</button>
            </form>

            {nlStatus.message && (
              <div className={`rosin-nl-feedback ${nlStatus.type}`}>
                {nlStatus.message}
              </div>
            )}

            <div className="rosin-social-compact">
              <a
                href="https://www.instagram.com/lughmani.perfumes"
                target="_blank"
                rel="noopener noreferrer"
                className="rosin-social-chip"
                title="Follow Lughmani Perfume on Instagram"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
                <span>@lughmani.perfumes</span>
              </a>

              <a
                href="https://www.tiktok.com/@lughmani.purfumes"
                target="_blank"
                rel="noopener noreferrer"
                className="rosin-social-chip"
                title="Follow Lughmani Perfume on TikTok"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
                </svg>
                <span>@lughmani.purfumes</span>
              </a>

              <a
                href="https://www.facebook.com/lughmani.perfumes"
                target="_blank"
                rel="noopener noreferrer"
                className="rosin-social-chip"
                title="Follow Lughmani Perfume on Facebook"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                </svg>
                <span>@lughmani.perfumes</span>
              </a>
            </div>
          </div>
        </div>

        {/* ─── COMPACT TRUST & BENEFITS STRIP ─── */}
        <div className="rosin-footer-trust-strip">
          <div className="rosin-trust-item">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z" />
            </svg>
            <span>Extrait de Parfum</span>
          </div>
          <span className="rosin-trust-sep" aria-hidden="true">|</span>
          <div className="rosin-trust-item">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <rect x="1" y="3" width="15" height="13" />
              <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
              <circle cx="5.5" cy="18.5" r="2.5" />
              <circle cx="18.5" cy="18.5" r="2.5" />
            </svg>
            <span>Cash on Delivery</span>
          </div>
        </div>

        {/* ─── BOTTOM COPYRIGHT BAR ─── */}
        <div className="rosin-footer-bottom">
          <div className="rosin-footer-copy">
            © 2026 <strong>Lughmani Perfume</strong>. All Rights Reserved.
          </div>

          <div className="rosin-footer-legal">
            <button type="button" onClick={() => setLegalModal('privacy')}>
              Privacy Policy
            </button>
            <span aria-hidden="true">•</span>
            <button type="button" onClick={() => setLegalModal('terms')}>
              Terms &amp; Conditions
            </button>
          </div>

          <button type="button" className="rosin-back-top" onClick={scrollToTop}>
            Back to Top ↑
          </button>
        </div>
      </div>

      {/* Functional Legal Modal for Privacy Policy & Terms */}
      {legalModal && (
        <div className="rosin-legal-overlay" onClick={() => setLegalModal(null)}>
          <div className="rosin-legal-modal" onClick={(e) => e.stopPropagation()}>
            <div className="rosin-legal-header">
              <h3>{legalModal === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}</h3>
              <button type="button" onClick={() => setLegalModal(null)} aria-label="Close">✕</button>
            </div>
            <div className="rosin-legal-body">
              {legalModal === 'privacy' ? (
                <>
                  <p>
                    Lughmani Perfume respects your privacy. Information submitted during checkout or
                    newsletter subscription (such as your name, shipping address, phone number, and email)
                    is used solely to process orders, coordinate Cash on Delivery across Pakistan, and
                    share requested updates.
                  </p>
                  <p>
                    We never sell or rent your personal details to third parties. For any privacy requests,
                    contact us at <strong>{storeInfo.contactEmail}</strong> or <strong>{storeInfo.phone}</strong>.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    All fragrances offered by Lughmani Perfume are handcrafted Extrait de Parfum formulations.
                    Orders placed on our storefront are confirmed via SMS/email and delivered nationwide across
                    Pakistan via Cash on Delivery (COD).
                  </p>
                  <p>
                    Delivery charges and estimated dispatch timelines are displayed transparently at checkout.
                    For assistance with an order, reach our support team on WhatsApp at <strong>0337 3746373</strong>.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
