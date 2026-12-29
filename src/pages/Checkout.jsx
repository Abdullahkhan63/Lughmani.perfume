import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';

export default function Checkout() {
  const { cartItems, cartTotal, fetchCart } = useCart();
  
  const [formData, setFormData] = useState({
    shipping_name: '',
    shipping_address: '',
    shipping_phone: '',
    customer_email: '',
    notes: ''
  });

  const [deliverySettings, setDeliverySettings] = useState({
    delivery_fee: 250,
    extra_item_delivery_fee: 100,
    free_delivery_threshold: 0,
    estimated_delivery_days: '2-4 Business Days',
    delivery_banner_text: 'Cash on Delivery (COD) Nationwide Across Pakistan'
  });

  const [orderPlaced, setOrderPlaced] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Fetch live delivery fee configured by Admin
  useEffect(() => {
    fetch('/api/settings/delivery')
      .then(res => res.json())
      .then(data => {
        if (data) setDeliverySettings(data);
      })
      .catch(err => console.error('Error fetching delivery settings:', err));
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const payload = {
        shipping_name: formData.shipping_name.trim(),
        shipping_address: formData.shipping_address.trim(),
        shipping_phone: formData.shipping_phone.trim(),
        customer_email: formData.customer_email.trim() || null,
        notes: formData.notes.trim() || null,
        items: cartItems.map(item => ({
          product_id: item.product_id,
          variant_id: item.variant_id,
          quantity: item.quantity,
          variant_name: item.variant_name,
          variant_price: item.variant_price
        }))
      };

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to place order');
      }

      setConfirmedOrder(data);
      setOrderPlaced(true);
      // Save recent order reference locally for instant "My Orders" lookup
      try {
        const recent = JSON.parse(localStorage.getItem('lp_recent_orders') || '[]');
        const next = [
          { orderNumber: data.orderNumber, email: formData.customer_email.trim().toLowerCase(), placedAt: new Date().toISOString() },
          ...recent.filter(r => r.orderNumber !== data.orderNumber)
        ].slice(0, 10);
        localStorage.setItem('lp_recent_orders', JSON.stringify(next));
      } catch { /* ignore storage errors */ }
      fetchCart(); // Clears customer cart upon successful placement
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const totalBottles = cartItems.reduce((sum, item) => sum + (parseInt(item.quantity) || 1), 0);
  const fee = parseFloat(deliverySettings.delivery_fee) || 0;
  const extraFee = parseFloat(deliverySettings.extra_item_delivery_fee ?? 100) || 0;
  const threshold = parseFloat(deliverySettings.free_delivery_threshold) || 0;
  const isFreeDelivery = threshold > 0 && cartTotal >= threshold;
  const deliveryAmount = totalBottles === 0 || isFreeDelivery ? 0 : fee + Math.max(0, totalBottles - 1) * extraFee;
  const finalPayableTotal = cartTotal + deliveryAmount;

  if (orderPlaced) {
    return (
      <div className="checkout-page">
        <div className="container" style={{ maxWidth: '600px' }}>
          <div className="checkout-section order-success lp-success-pop">
            <div className="order-success-icon">✨</div>
            <h2>Order Confirmed!</h2>
            <p>Thank you for choosing Lughmani Perfumes. Your luxury fragrance is being prepared for dispatch.</p>
            
            <div style={{
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '16px 20px',
              margin: '20px 0',
              textAlign: 'left',
              fontSize: '0.9rem'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Order Reference:</span>
                <span style={{ color: 'var(--gold-primary)', fontWeight: 700 }}>
                  {confirmedOrder?.orderNumber || `#${confirmedOrder?.orderId}`}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Payment Method:</span>
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>Cash on Delivery (Pay at Doorstep)</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Delivery ({deliverySettings.estimated_delivery_days || 'Standard'}):</span>
                <span style={{ color: deliveryAmount === 0 ? '#10B981' : 'var(--text-primary)', fontWeight: 600 }}>
                  {deliveryAmount === 0 ? 'FREE' : `PKR ${deliveryAmount.toLocaleString()}`}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-subtle)', paddingTop: '8px', marginTop: '8px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Final Total:</span>
                <span style={{ color: 'var(--gold-primary)', fontWeight: 700, fontSize: '1.1rem' }}>
                  PKR {Number(confirmedOrder?.total || finalPayableTotal).toLocaleString()}
                </span>
              </div>
            </div>

            <div style={{
              background: 'rgba(184, 146, 106, 0.10)',
              border: '1px solid var(--border-gold)',
              borderRadius: '8px',
              padding: '16px',
              margin: '20px 0',
              textAlign: 'left',
              fontSize: '0.9rem',
              lineHeight: '1.6'
            }}>
              <div style={{ color: 'var(--gold-primary)', fontWeight: 700, marginBottom: '6px' }}>
                🔔 Delivery & SMS Dispatch:
              </div>
              <div>• <strong>SMS Order Notification</strong> sent to: <strong>{formData.shipping_phone}</strong></div>
              {formData.customer_email && (
                <div>• <strong>Digital Order Receipt</strong> emailed to: <strong>{formData.customer_email}</strong></div>
              )}
              <div style={{ marginTop: '6px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                🚚 Estimated delivery timeframe: {deliverySettings.estimated_delivery_days || '2-4 Business Days'}.
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center', marginTop: '18px' }}>
              {confirmedOrder?.orderNumber && formData.customer_email && (
                <>
                  <Link
                    to={`/track-order?order=${encodeURIComponent(confirmedOrder.orderNumber)}&email=${encodeURIComponent(formData.customer_email.trim())}`}
                    className="btn-gold"
                    style={{ textDecoration: 'none' }}
                  >
                    Track My Order
                  </Link>
                  <a
                    href={`/api/orders/${encodeURIComponent(confirmedOrder.orderNumber)}/invoice?email=${encodeURIComponent(formData.customer_email.trim())}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-outline"
                    style={{ textDecoration: 'none', padding: '12px 22px', display: 'inline-flex', alignItems: 'center' }}
                  >
                    ⬇ Download PDF Invoice
                  </a>
                </>
              )}
              <Link to="/products" className="btn-outline" style={{ textDecoration: 'none', padding: '12px 22px', display: 'inline-flex', alignItems: 'center' }}>
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="checkout-page">
        <div className="container" style={{ maxWidth: '600px' }}>
          <div className="checkout-section order-success">
            <h2>Your Cart is Empty</h2>
            <p style={{ marginBottom: '24px' }}>Add some products to your cart before proceeding to checkout.</p>
            <Link to="/products" className="btn-gold">Browse Collection</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-page">
      <div className="container">
        <div className="checkout-grid">
          
          <div className="checkout-form-container">
            <h1 className="section-title" style={{ fontSize: '2rem', marginBottom: '8px' }}>Checkout</h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '28px' }}>
              Complete your order with Cash on Delivery. No account or password required.
            </p>
            
            <form className="checkout-section" onSubmit={handleSubmit}>
              <h3 style={{ marginBottom: '20px' }}>Delivery & Shipping Information</h3>
              
              {error && <div className="auth-error" style={{ marginBottom: '16px' }}>{error}</div>}

              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input 
                  type="text" 
                  name="shipping_name" 
                  className="form-input" 
                  placeholder="e.g. Muhammad Ali"
                  value={formData.shipping_name} 
                  onChange={handleChange} 
                  required 
                />
              </div>

              <div className="form-group">
                <label className="form-label">Phone Number (For SMS & Courier) *</label>
                <input 
                  type="tel" 
                  name="shipping_phone" 
                  className="form-input" 
                  placeholder="e.g. 0300 1234567"
                  value={formData.shipping_phone} 
                  onChange={handleChange} 
                  required 
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email Address * (For Order Confirmation, PDF Invoice &amp; Tracking)</label>
                <input 
                  type="email" 
                  name="customer_email" 
                  className="form-input" 
                  placeholder="e.g. name@gmail.com"
                  value={formData.customer_email} 
                  onChange={handleChange} 
                  required 
                />
              </div>

              <div className="form-group">
                <label className="form-label">Complete Delivery Address *</label>
                <textarea 
                  name="shipping_address" 
                  className="form-input" 
                  rows="3"
                  placeholder="House/Apartment #, Street, Sector/Area, City"
                  value={formData.shipping_address} 
                  onChange={handleChange} 
                  required 
                ></textarea>
              </div>

              <div className="form-group">
                <label className="form-label">Order Notes / Delivery Instructions (Optional)</label>
                <input 
                  type="text" 
                  name="notes" 
                  className="form-input" 
                  placeholder="e.g. Call before arrival, leave with security"
                  value={formData.notes} 
                  onChange={handleChange} 
                />
              </div>

              <div style={{
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                padding: '12px 16px',
                marginTop: '16px',
                fontSize: '0.84rem',
                color: 'var(--text-secondary)'
              }}>
                <span style={{ color: 'var(--gold-primary)', fontWeight: 700 }}>💵 Payment on Delivery:</span>{' '}
                Pay cash upon receiving and inspecting your perfume parcel.
              </div>

              <button 
                type="submit" 
                className="btn-gold" 
                style={{ width: '100%', justifyContent: 'center', marginTop: '24px', padding: '16px' }}
                disabled={loading}
              >
                {loading ? 'Confirming Order...' : `Place Order (Cash on Delivery) — PKR ${finalPayableTotal.toLocaleString()}`}
              </button>
            </form>
          </div>

          <div className="checkout-summary-container">
            <div className="checkout-section" style={{ position: 'sticky', top: '100px' }}>
              <h3 style={{ marginBottom: '18px' }}>Order Summary</h3>
              
              <div className="order-items-list" style={{ marginBottom: '20px' }}>
                {cartItems.map(item => (
                  <div key={item.id} className="order-summary-item">
                    <div>
                      <div style={{ fontWeight: 600 }}>{item.product_name}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {item.variant_name} x {item.quantity}
                      </div>
                    </div>
                    <div style={{ fontWeight: 600 }}>PKR {parseFloat(item.variant_price * item.quantity).toLocaleString()}</div>
                  </div>
                ))}
              </div>

              <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '16px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '0.9rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Subtotal</span>
                  <span>PKR {cartTotal.toLocaleString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '0.9rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>
                    Delivery ({totalBottles} {totalBottles === 1 ? 'perfume' : 'perfumes'} • {deliverySettings.estimated_delivery_days || 'Standard'})
                  </span>
                  <span style={{ color: deliveryAmount === 0 ? '#10B981' : 'var(--text-primary)', fontWeight: 600 }}>
                    {deliveryAmount === 0 ? 'FREE' : `PKR ${deliveryAmount.toLocaleString()}`}
                  </span>
                </div>
                {!isFreeDelivery && totalBottles > 0 && extraFee > 0 && (
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
                    {totalBottles === 1
                      ? `PKR ${fee.toLocaleString()} for 1st perfume (+PKR ${extraFee.toLocaleString()} per extra perfume)`
                      : `PKR ${fee.toLocaleString()} (1st) + PKR ${(extraFee * (totalBottles - 1)).toLocaleString()} (${totalBottles - 1} extra × PKR ${extraFee.toLocaleString()})`}
                  </div>
                )}
                {isFreeDelivery ? (
                  <div style={{ fontSize: '0.78rem', color: '#10B981', background: 'rgba(16, 185, 129, 0.1)', padding: '6px 10px', borderRadius: '4px', marginBottom: '8px' }}>
                    🎉 Complimentary Free Delivery Applied!
                  </div>
                ) : threshold > 0 ? (
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
                    💡 Add PKR {Math.max(0, threshold - cartTotal).toLocaleString()} more for <strong>FREE delivery</strong>!
                  </div>
                ) : null}
              </div>

              <div className="order-summary-total">
                <span>Total (Cash on Delivery)</span>
                <span style={{ color: 'var(--gold-primary)' }}>PKR {finalPayableTotal.toLocaleString()}</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
