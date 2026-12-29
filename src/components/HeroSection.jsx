import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

const FALLBACK_SLIDES = [
  {
    id: 'slide-1',
    image_url: '/hero-perfume.jpg',
    title: 'LUGHMANI PERFUME',
    subtitle: 'The Signature Extrait Collection',
    cta_text: 'Explore Collection',
    cta_link: '/products'
  },
  {
    id: 'slide-2',
    image_url: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=1920&q=85',
    title: 'LUGHMANI PERFUME',
    subtitle: 'Warm Amber, Saffron & Noble Oud',
    cta_text: 'Shop Woody & Oud',
    cta_link: '/products'
  },
  {
    id: 'slide-3',
    image_url: 'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=1920&q=85',
    title: 'LUGHMANI PERFUME',
    subtitle: 'Luminous Botanicals & Damask Rose',
    cta_text: 'Discover Florals',
    cta_link: '/products'
  },
  {
    id: 'slide-4',
    image_url: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=1920&q=85',
    title: 'LUGHMANI PERFUME',
    subtitle: 'Midnight Velvet, Musk & Leather',
    cta_text: 'Explore Evening Scents',
    cta_link: '/products'
  },
  {
    id: 'slide-5',
    image_url: 'https://images.unsplash.com/photo-1615634260167-c8cdede054de?auto=format&fit=crop&w=1920&q=85',
    title: 'LUGHMANI PERFUME',
    subtitle: 'Handcrafted Extrait de Parfum',
    cta_text: 'Our Story',
    cta_link: '/about'
  }
];

const FALLBACK_BUTTONS = [
  { id: 'hero-btn-1', label: 'Explore Collection', link: '/products', style: 'solid' },
  { id: 'hero-btn-2', label: 'Our Story', link: '/about', style: 'glass' }
];

export default function HeroSection() {
  const [slides, setSlides] = useState(FALLBACK_SLIDES);
  const [heroButtons, setHeroButtons] = useState(FALLBACK_BUTTONS);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const heroRef = useRef(null);
  const touchStartX = useRef(null);

  // Fetch Admin-managed hero slides & buttons from backend
  useEffect(() => {
    fetch('/api/settings/hero-slides')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setSlides(data);
        }
      })
      .catch(() => {});

    fetch('/api/settings/hero-buttons')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setHeroButtons(data);
        }
      })
      .catch(() => {});
  }, []);

  // Auto-change slide every 5 seconds (5000ms)
  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [slides.length, currentIndex]);

  const goPrev = () => {
    setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const goNext = () => {
    setCurrentIndex((prev) => (prev + 1) % slides.length);
  };

  const handleMouseMove = (e) => {
    const el = heroRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 5, ry: x * 6 });
  };

  const handleMouseLeave = () => setTilt({ rx: 0, ry: 0 });

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null || slides.length <= 1) return;
    const endX = e.changedTouches?.[0]?.clientX;
    if (typeof endX !== 'number') return;
    const delta = endX - touchStartX.current;
    if (Math.abs(delta) > 45) {
      if (delta < 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
  };

  const activeSlide = slides[currentIndex] || slides[0];

  return (
    <section
      ref={heroRef}
      className="hero rosin-hero hero-3d-stage"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Auto-Crossfading Background Slides (5s interval) */}
      <div className="rosin-slides-track">
        {slides.map((slide, idx) => (
          <div
            key={slide.id || idx}
            className={`rosin-slide-bg ${idx === currentIndex ? 'active' : ''}`}
          >
            <img
              src={slide.image_url}
              alt={slide.title || 'Lughmani Perfume'}
            />
          </div>
        ))}
      </div>

      <div className="rosin-hero-overlay" />
      <div className="gucci-hero-frame" />

      {/* Centerpiece Brand & Slide Caption */}
      <div className="container gucci-hero-container">
        <div
          key={activeSlide.id || currentIndex}
          className="rosin-hero-content hero-3d-content"
          style={{
            transform: `perspective(1200px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateZ(40px)`
          }}
        >
          <div className="gucci-hero-ornament lp-hero-enter lp-hero-d1" aria-hidden="true">
            <span className="ornament-line" />
            <span className="ornament-diamond" />
            <span className="ornament-line" />
          </div>

          <h1 className="gucci-hero-title lp-hero-enter lp-hero-d2">
            {activeSlide.title === 'LUGHMANI PERFUME' || !activeSlide.title ? (
              <>
                LUGHMANI <span className="gold-word">PERFUME</span>
              </>
            ) : (
              activeSlide.title
            )}
          </h1>

          {activeSlide.subtitle && (
            <p className="rosin-hero-caption lp-hero-enter lp-hero-d3">{activeSlide.subtitle}</p>
          )}

          {heroButtons.length > 0 && (
            <div className="gucci-hero-actions lp-hero-enter lp-hero-d4">
              {heroButtons.map((btn) => {
                const cls = btn.style === 'glass' ? 'btn-gucci-glass' : 'btn-gucci-white';
                const href = btn.link || '/products';
                const isExternal = /^https?:\/\//i.test(href);
                return isExternal ? (
                  <a key={btn.id} href={href} target="_blank" rel="noopener noreferrer" className={cls}>
                    {btn.label}
                  </a>
                ) : (
                  <Link key={btn.id} to={href} className={cls}>
                    {btn.label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Rosin Minimalist Prev / Next Arrows */}
      {slides.length > 1 && (
        <>
          <button
            type="button"
            className="rosin-slider-arrow prev"
            onClick={goPrev}
            aria-label="Previous slide"
          >
            ‹
          </button>
          <button
            type="button"
            className="rosin-slider-arrow next"
            onClick={goNext}
            aria-label="Next slide"
          >
            ›
          </button>
        </>
      )}
    </section>
  );
}
