import React, { useEffect, useState } from 'react';

/**
 * Subtle Haute-Parfumerie UI Polish:
 * 1. Top champagne-gold scroll progress hairline
 * 2. Smooth desktop ambient gold cursor ring (auto-disabled on touch devices)
 */
export default function LuxuryPolish() {
  const [scrollPct, setScrollPct] = useState(0);
  const [cursorPos, setCursorPos] = useState({ x: -100, y: -100, visible: false, hover: false });

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      setScrollPct(total > 0 ? Math.min(100, (window.scrollY / total) * 100) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    // Only enable subtle luxury cursor ring on fine-pointer desktop devices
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

