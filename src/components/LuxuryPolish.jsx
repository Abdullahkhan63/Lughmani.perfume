import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

const REVEAL_RULES = [
  { selector: '.pdp-media-col, .contact-main-grid > div:first-child, .checkout-form-container', cls: 'lp-reveal-left' },
  { selector: '.pdp-info-col, .contact-main-grid > div:last-child, .checkout-summary', cls: 'lp-reveal-right' },
  { selector: '.rosin-banner-card, .pdp-image-stage', cls: 'lp-reveal-zoom' },
  {
    selector: [
      '.product-card',
      '.gucci-section-header',
      '.rosin-olfactory-card',
      '.rosin-scent-finder',
      '.rosin-promise-card',
      '.pdp-acc-item',
      '.track-result-card',
      '.my-order-card',
      '.checkout-section',
      '.rosin-footer-col'
    ].join(', '),
    cls: 'lp-reveal'
  }
];

/**
 * Haute-Parfumerie UI Polish & Smooth Scroll-Reveal Engine:
 * 1. Top champagne-gold scroll progress hairline
 * 2. Smooth desktop ambient gold cursor ring (auto-disabled on touch devices)
 * 3. GPU-accelerated scroll-triggered reveal animations across mobile & desktop
 */
export default function LuxuryPolish() {
  const location = useLocation();
  const [scrollPct, setScrollPct] = useState(0);
  const [cursorPos, setCursorPos] = useState({ x: -100, y: -100, visible: false, hover: false });

  // 1. Top Gold Scroll Progress Bar
  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      setScrollPct(total > 0 ? Math.min(100, (window.scrollY / total) * 100) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [location.pathname]);

  // 2. Desktop-Only Ambient Gold Cursor Ring
  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return;

    const onMove = (e) => {
      const target = e.target;
      const isInteractive = Boolean(
        target && target.closest('a, button, input, select, .product-card, .rosin-banner-card')
      );
      setCursorPos({ x: e.clientX, y: e.clientY, visible: true, hover: isInteractive });
    };

    const onLeave = () => setCursorPos((prev) => ({ ...prev, visible: false }));

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  // 3. Global Mobile & Desktop Smooth Scroll-Reveal Animations
  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('lp-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );

    const registerElements = () => {
      REVEAL_RULES.forEach(({ selector, cls }) => {
        const nodes = document.querySelectorAll(selector);
        nodes.forEach((el, idx) => {
          if (el.dataset.lpRevealBound === '1') return;
          el.dataset.lpRevealBound = '1';
          el.classList.add(cls);

          // Gentle stagger for sibling cards & sections (0ms, 65ms, 130ms, 195ms)
          const stagger = cls === 'lp-reveal' ? (idx % 4) * 65 : 0;
          el.style.setProperty('--lp-reveal-delay', `${stagger}ms`);

          // Immediately reveal items already visible in viewport
          const rect = el.getBoundingClientRect();
          if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) {
            requestAnimationFrame(() => el.classList.add('lp-revealed'));
          } else {
            observer.observe(el);
          }
        });
      });
    };

    registerElements();

    // Watch for async-loaded products, accordions, or filtered items
    const mutObserver = new MutationObserver(() => {
      registerElements();
    });
    mutObserver.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      mutObserver.disconnect();
    };
  }, [location.pathname, location.search]);

  return (
    <>
      {/* Top Champagne-Gold Scroll Progress Hairline */}
      <div className="lux-scroll-progress" aria-hidden="true">
        <div className="lux-scroll-progress-bar" style={{ width: `${scrollPct}%` }} />
      </div>

      {/* Subtle Ambient Gold Cursor Ring (Desktop Only) */}
      <div
        className={`lux-cursor-ring ${cursorPos.visible ? 'visible' : ''} ${cursorPos.hover ? 'hover' : ''}`}
        style={{
          transform: `translate3d(${cursorPos.x}px, ${cursorPos.y}px, 0)`
        }}
        aria-hidden="true"
      />
    </>
  );
}
