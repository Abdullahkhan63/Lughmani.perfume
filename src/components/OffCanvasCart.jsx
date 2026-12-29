import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';

export default function OffCanvasCart() {
  const { cartItems, cartOpen, setCartOpen, updateQuantity, removeFromCart, cartTotal } = useCart();
  const [deliverySettings, setDeliverySettings] = useState({ delivery_fee: 250, extra_item_delivery_fee: 100, free_delivery_threshold: 0 });
  const [removingIds, setRemovingIds] = useState({});
  const navigate = useNavigate();

  const handleAnimatedRemove = (id) => {
    if (removingIds[id]) return;
    setRemovingIds((prev) => ({ ...prev, [id]: true }));
    setTimeout(() => {
      removeFromCart(id);
      setRemovingIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }, 240);
  };

  useEffect(() => {
    fetch('/api/settings/delivery')
      .then(res => res.json())
      .then(data => { if (data) setDeliverySettings(data); })
      .catch(() => {});
  }, []);

  const handleCheckout = () => {
    setCartOpen(false);
    navigate('/checkout');
  };

  const totalBottles = cartItems.reduce((sum, item) => sum + (parseInt(item.quantity) || 1), 0);
  const baseFee = parseFloat(deliverySettings.delivery_fee) || 0;
  const extraFee = parseFloat(deliverySettings.extra_item_delivery_fee ?? 100) || 0;
  const threshold = parseFloat(deliverySettings.free_delivery_threshold) || 0;
  const isFreeDelivery = threshold > 0 && cartTotal >= threshold;
  const deliveryAmount = totalBottles === 0 || isFreeDelivery ? 0 : baseFee + Math.max(0, totalBottles - 1) * extraFee;
  const progressPercent = threshold > 0 ? Math.min(100, Math.round((cartTotal / threshold) * 100)) : 100;

  return (
    <>
      <div 
        className={`cart-overlay ${cartOpen ? 'open' : ''}`} 
        onClick={() => setCartOpen(false)}
      />
      <div className={`cart-drawer ${cartOpen ? 'open' : ''}`}>
        <div className="cart-header">
          <h2>Your Cart</h2>
          <button className="cart-close" onClick={() => setCartOpen(false)}>✕</button>
        </div>

        <div className="cart-items">
          {cartItems.length === 0 ? (
            <div className="cart-empty">
              <div className="cart-empty-icon">🛍️</div>
              <p>Your cart is empty.</p>
              <p style={{ fontSize: '0.85rem', marginTop: '10px' }}>Discover our luxurious fragrances.</p>
            </div>
          ) : (
            cartItems.map(item => (
              <div key={item.id} className={`cart-item ${removingIds[item.id] ? 'removing' : ''}`}>
                <div className="cart-item-image">
                  {item.image_url ? (
                    <img src={item.image_url} alt={item.product_name} loading="lazy" decoding="async" />
                  ) : (
                    <div className="placeholder-img">L</div>
                  )}
                </div>
                <div className="cart-item-info">
                  <div className="cart-item-name">{item.product_name}</div>
                  <div className="cart-item-variant">{item.variant_name}</div>
                  <div className="cart-item-bottom">
                    <div className="cart-item-qty">
                      <button type="button" onClick={() => updateQuantity(item.id, item.quantity - 1)} aria-label="Decrease quantity">-</button>
                      <span>{item.quantity}</span>
                      <button type="button" onClick={() => updateQuantity(item.id, item.quantity + 1)} aria-label="Increase quantity">+</button>
                    </div>
                    <div className="cart-item-price">
                      PKR {parseFloat(item.variant_price * item.quantity).toLocaleString()}
                    </div>
                  </div>
                  <button type="button" className="cart-item-remove" onClick={() => handleAnimatedRemove(item.id)}>Remove</button>
                </div>
              </div>
            ))
          )}
        </div>

        {cartItems.length > 0 && (
          <div className="cart-footer">
            {threshold > 0 && (
              <div style={{ marginBottom: '14px', background: 'var(--bg-secondary)', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: '0.8rem', marginBottom: '6px', display: 'flex', justifyContent: 'space-between' }}>
                  <span>
                    {isFreeDelivery ? '🎉 You unlocked FREE Delivery!' : `Add PKR ${Math.max(0, threshold - cartTotal).toLocaleString()} more for FREE Delivery`}
                  </span>
                  <span style={{ fontWeight: 700, color: 'var(--gold-primary)' }}>{progressPercent}%</span>
                </div>
                <div style={{ height: '6px', background: 'var(--border-subtle)', borderRadius: '3px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${progressPercent}%`, background: isFreeDelivery ? '#10B981' : 'var(--gold-primary)', transition: 'width 0.3s ease' }}></div>
                </div>
              </div>
            )}

            <div className="cart-total" style={{ marginBottom: '6px' }}>
              <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Subtotal</span>
              <span style={{ fontSize: '1rem' }}>PKR {cartTotal.toLocaleString()}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', marginBottom: '4px' }}>
              <span style={{ color: 'var(--text-muted)' }}>
                Delivery ({totalBottles} {totalBottles === 1 ? 'perfume' : 'perfumes'})
              </span>
              <span style={{ color: deliveryAmount === 0 ? '#10B981' : 'var(--text-primary)', fontWeight: 600 }}>
                {deliveryAmount === 0 ? 'FREE' : `PKR ${deliveryAmount.toLocaleString()}`}
              </span>
            </div>
            {!isFreeDelivery && extraFee > 0 && (
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
                PKR {baseFee.toLocaleString()} for 1st perfume + PKR {extraFee.toLocaleString()} per extra perfume
              </div>
            )}

            <button className="btn-gold" style={{ width: '100%', justifyContent: 'center' }} onClick={handleCheckout}>
              Proceed to Checkout — PKR {(cartTotal + deliveryAmount).toLocaleString()}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
