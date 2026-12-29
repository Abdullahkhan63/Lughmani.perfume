import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';

export default function ProductCard({ product }) {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const imgWrapRef = useRef(null);
  const [quickAdded, setQuickAdded] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState('50% 50%');
  const [isHovered, setIsHovered] = useState(false);

  const handleImageMove = (e) => {
    const el = imgWrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  };

  const handleQuickAdd = (e) => {
    e.stopPropagation();
    if (quickAdded) return;
    addToCart(product.id, null, 1, {
      product_name: product.name,
      image_url: product.image_url,
      variant_name: 'Standard (100ml)',
      variant_price: product.price
    });
    setQuickAdded(true);
    setTimeout(() => setQuickAdded(false), 1800);
  };

  return (
    <div
      className="product-card gucci-card hd-zoom-card"
      onClick={() => navigate(`/product/${product.id}`)}
    >
      <div
        ref={imgWrapRef}
        className="product-card-image"
        onMouseEnter={() => setIsHovered(true)}
        onMouseMove={handleImageMove}
        onMouseLeave={() => {
          setIsHovered(false);
          setZoomOrigin('50% 50%');
        }}
      >
        {product.featured && <div className="product-card-badge">Signature</div>}
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className="hd-zoom-img"
            style={{
              transformOrigin: zoomOrigin,
              transform: isHovered ? 'scale(1.22)' : 'scale(1)'
            }}
          />
        ) : (
          <div className="placeholder-img">L</div>
        )}
        <button
          type="button"
          className={`gucci-quick-add ${quickAdded ? 'added' : ''}`}
          onClick={handleQuickAdd}
          title="Add to Bag"
        >
          {quickAdded ? '✓ Added to Bag' : 'Add to Bag'}
        </button>
      </div>
      <div className="product-card-body gucci-card-body">
        <div className="product-card-category">{product.category_name || 'Extrait de Parfum'}</div>
        <h3 className="product-card-name">{product.name}</h3>
        <div className="product-card-price">
          PKR {parseFloat(product.price).toLocaleString()}
        </div>
      </div>
    </div>
  );
}
