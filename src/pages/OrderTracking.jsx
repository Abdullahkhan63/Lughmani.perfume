import React, { useEffect, useState } from 'react';
import { useSearchParams, useLocation, Link } from 'react-router-dom';

const TRACKING_STEPS = [
  { key: 'order_placed', label: 'Order Placed' },
  { key: 'order_confirmed', label: 'Order Confirmed' },
  { key: 'processing', label: 'Processing' },
  { key: 'packed', label: 'Packed' },
  { key: 'dispatched', label: 'Dispatched' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' }
];

const EXCEPTION_STATUSES = ['cancelled', 'returned', 'refunded'];

function getStepIndex(status) {
  return TRACKING_STEPS.findIndex(s => s.key === status);
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function OrderTracking() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = location.pathname === '/my-orders' ? 'my-orders' : 'track';

  const [activeTab, setActiveTab] = useState(initialTab);

  // Track Order state
  const [orderInput, setOrderInput] = useState(searchParams.get('order') || '');
  const [emailInput, setEmailInput] = useState(searchParams.get('email') || '');
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [copiedTracking, setCopiedTracking] = useState(false);

  // My Orders state
  const [lookupEmail, setLookupEmail] = useState(searchParams.get('email') || '');
  const [lookupPhone, setLookupPhone] = useState('');
  const [myOrders, setMyOrders] = useState([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [expandedOrderId, setExpandedOrderId] = useState(null);

  useEffect(() => {
    setActiveTab(location.pathname === '/my-orders' ? 'my-orders' : 'track');
  }, [location.pathname]);

  const fetchTrackedOrder = async (ordNum, em) => {
    if (!ordNum || !em) return;
    setTrackLoading(true);
    setTrackError('');
    try {
      const res = await fetch(
        `/api/orders/track?orderNumber=${encodeURIComponent(ordNum.trim())}&email=${encodeURIComponent(em.trim())}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not locate order.');
      setTrackedOrder(data.order);
    } catch (err) {
      setTrackedOrder(null);
      setTrackError(err.message);
    } finally {
      setTrackLoading(false);
    }
  };

  // Auto-track if URL query params are provided (e.g. from email "Track My Order" button)
  useEffect(() => {
    const qOrder = searchParams.get('order');
    const qEmail = searchParams.get('email');
    if (qOrder && qEmail) {
      setOrderInput(qOrder);
      setEmailInput(qEmail);
      setActiveTab('track');
      fetchTrackedOrder(qOrder, qEmail);
    }
  }, [searchParams]);

  // Pre-fill My Orders email from recent local order if available
  useEffect(() => {
    try {
      const recent = JSON.parse(localStorage.getItem('lp_recent_orders') || '[]');
      if (Array.isArray(recent) && recent.length > 0 && !lookupEmail && recent[0].email) {
        setLookupEmail(recent[0].email);
        if (location.pathname === '/my-orders') {
          handleLookupOrders(null, recent[0].email, '');
        }
      }
    } catch { /* ignore */ }
  }, []);

  const handleTrackSubmit = (e) => {
    e.preventDefault();
    if (!orderInput.trim() || !emailInput.trim()) {
      setTrackError('Please enter both your Order ID and verified email address.');
      return;
    }
    setSearchParams({ order: orderInput.trim(), email: emailInput.trim() });
    fetchTrackedOrder(orderInput, emailInput);
  };

  const handleLookupOrders = async (e, overrideEmail, overridePhone) => {
    if (e) e.preventDefault();
    const em = (overrideEmail ?? lookupEmail).trim();
    const ph = (overridePhone ?? lookupPhone).trim();
    if (!em) {
      setLookupError('Please enter the email address you used when ordering.');
      return;
    }
    setLookupLoading(true);
    setLookupError('');
    try {
      const res = await fetch('/api/orders/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: em, phone: ph || undefined })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not fetch orders.');
      setMyOrders(data.orders || []);
      if ((data.orders || []).length === 0) {
        setLookupError('No orders found for this email address.');
      }
    } catch (err) {
      setMyOrders([]);
      setLookupError(err.message);
    } finally {
      setLookupLoading(false);
    }
  };

  const handleDownloadInvoice = (orderNumber, email) => {
    const url = `/api/orders/${encodeURIComponent(orderNumber)}/invoice?email=${encodeURIComponent(email)}`;
    window.open(url, '_blank');
  };

  const handleCopyTracking = (num) => {
    if (!num) return;
    navigator.clipboard?.writeText(num);
    setCopiedTracking(true);
    setTimeout(() => setCopiedTracking(false), 2000);
  };

  const currentStepIdx = trackedOrder ? getStepIndex(trackedOrder.status) : -1;
  const isException = trackedOrder ? EXCEPTION_STATUSES.includes(trackedOrder.status) : false;

  return (
    <div className="track-page">
      <div className="container track-container">
        {/* Header */}
        <div className="track-header">
          <div className="track-eyebrow">LUGHMANI CONCIERGE</div>
          <h1 className="track-title">Order Tracking &amp; History</h1>
          <p className="track-subtitle">
            Follow your fragrance from our atelier to your doorstep, or download your official PDF invoice anytime.
          </p>

          <div className="track-tabs">
            <button
              type="button"
              className={`track-tab-btn ${activeTab === 'track' ? 'active' : ''}`}
              onClick={() => setActiveTab('track')}
            >
              Live Order Tracker
            </button>
            <button
              type="button"
              className={`track-tab-btn ${activeTab === 'my-orders' ? 'active' : ''}`}
              onClick={() => setActiveTab('my-orders')}
            >
              My Orders
            </button>
          </div>
        </div>

        {/* ─── TAB 1: LIVE ORDER TRACKING ─── */}
        {activeTab === 'track' && (
          <>
            <form className="track-search-card" onSubmit={handleTrackSubmit}>
              <div className="track-search-grid">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Order ID *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. LP-20261217-4821"
                    value={orderInput}
                    onChange={(e) => setOrderInput(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Verified Email Address *</label>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="email@example.com"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="track-submit-btn" disabled={trackLoading}>
                  {trackLoading ? 'Locating...' : 'Track Order'}
                </button>
              </div>
              {trackError && <div className="track-error">{trackError}</div>}
            </form>

            {trackedOrder && (
              <div className="track-result-card">
                {/* Top Summary Bar */}
                <div className="track-summary-bar">
                  <div>
                    <div className="track-meta-label">ORDER ID</div>
                    <div className="track-order-id">{trackedOrder.order_number || `#${trackedOrder.id}`}</div>
                    <div className="track-meta-sub">
                      Placed on {formatDate(trackedOrder.created_at)}
                    </div>
                  </div>
                  <div className="track-summary-actions">
                    <span className={`track-status-pill status-${trackedOrder.status}`}>
                      {trackedOrder.statusLabel}
                    </span>
                    <button
                      type="button"
                      className="track-invoice-btn"
                      onClick={() => handleDownloadInvoice(trackedOrder.order_number || trackedOrder.id, trackedOrder.customer_email || emailInput)}
                    >
                      ⬇ Download PDF Invoice
                    </button>
                  </div>
                </div>

                {/* Key Info Strip */}
                <div className="track-info-grid">
                  <div className="track-info-tile">
                    <span className="track-meta-label">ESTIMATED DELIVERY</span>
                    <strong>{trackedOrder.estimated_delivery_date || '2–4 Business Days'}</strong>
                  </div>
                  <div className="track-info-tile">
                    <span className="track-meta-label">LAST STATUS UPDATE</span>
                    <strong>{formatDate(trackedOrder.status_updated_at || trackedOrder.created_at)}</strong>
                  </div>
                  <div className="track-info-tile">
                    <span className="track-meta-label">PAYMENT STATUS</span>
                    <strong style={{ textTransform: 'capitalize' }}>
                      {trackedOrder.payment_status || 'Pending'} ({(trackedOrder.payment_method || 'COD').toUpperCase()})
                    </strong>
                  </div>
                  <div className="track-info-tile">
                    <span className="track-meta-label">COURIER &amp; TRACKING</span>
                    {trackedOrder.tracking_number ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong>
                          {trackedOrder.courier_name ? `${trackedOrder.courier_name}: ` : ''}
                          <span style={{ fontFamily: 'monospace', color: 'var(--gold-primary)' }}>
                            {trackedOrder.tracking_number}
                          </span>
                        </strong>
                        <button
                          type="button"
                          className="track-copy-btn"
                          onClick={() => handleCopyTracking(trackedOrder.tracking_number)}
                        >
                          {copiedTracking ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                    ) : (
                      <strong>Assigned at Dispatch</strong>
                    )}
                  </div>
                </div>

                {/* 7-Step Visual Progress Bar OR Exception Banner */}
                {isException ? (
                  <div className={`track-exception-banner status-${trackedOrder.status}`}>
                    <strong>Order Status: {trackedOrder.statusLabel}</strong>
                    <p>
                      {trackedOrder.status === 'cancelled' && 'This order has been cancelled. Contact our concierge if you need assistance.'}
                      {trackedOrder.status === 'returned' && 'This parcel has been marked as returned.'}
                      {trackedOrder.status === 'refunded' && 'Your refund for this order has been processed.'}
                    </p>
                  </div>
                ) : (
                  <div className="track-stepper-wrap">
                    <div className="track-stepper">
                      {TRACKING_STEPS.map((step, idx) => {
                        const isCompleted = currentStepIdx > idx || (currentStepIdx === TRACKING_STEPS.length - 1 && idx === currentStepIdx);
                        const isCurrent = currentStepIdx === idx && currentStepIdx < TRACKING_STEPS.length - 1;
                        const stateClass = isCompleted ? 'completed' : isCurrent ? 'current' : 'upcoming';
                        return (
                          <div key={step.key} className={`track-step ${stateClass}`}>
                            <div className="track-step-node">
                              {isCompleted ? '✓' : idx + 1}
                            </div>
                            <div className="track-step-label">{step.label}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Order History & Items 2-Column */}
                <div className="track-details-grid">
                  {/* Status History Timeline */}
                  <div className="track-panel">
                    <h3 className="track-panel-title">Order Status History</h3>
                    <div className="track-timeline">
                      {[...(trackedOrder.history || [])].reverse().map((h, idx) => (
                        <div key={h.id || idx} className="track-timeline-item">
                          <div className="track-timeline-dot" />
                          <div className="track-timeline-content">
                            <div className="track-timeline-top">
                              <strong>{h.statusLabel || h.status}</strong>
                              <span>{formatDate(h.created_at)}</span>
                            </div>
                            {h.note && <p className="track-timeline-note">{h.note}</p>}
                            {(h.courier_name || h.tracking_number) && (
                              <div className="track-timeline-meta">
                                {h.courier_name && <span>Courier: {h.courier_name}</span>}
                                {h.tracking_number && <span>Tracking #: {h.tracking_number}</span>}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Items & Totals */}
                  <div className="track-panel">
                    <h3 className="track-panel-title">Order Summary</h3>
                    <div className="track-items-list">
                      {(trackedOrder.items || []).map((item, idx) => (
                        <div key={item.id || idx} className="track-item-row">
                          <div className="track-item-left">
                            {item.image_url && (
                              <img src={item.image_url} alt={item.product_name} className="track-item-thumb" />
                            )}
                            <div>
                              <div className="track-item-name">{item.product_name}</div>
                              <div className="track-item-meta">
                                {item.variant_name || 'Standard'} &times; {item.quantity}
                              </div>
                            </div>
                          </div>
                          <div className="track-item-price">
                            PKR {(parseFloat(item.price) * item.quantity).toLocaleString()}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="track-totals">
                      <div><span>Subtotal</span><span>PKR {parseFloat(trackedOrder.subtotal ?? trackedOrder.total).toLocaleString()}</span></div>
                      <div><span>Delivery Charges</span><span>{parseFloat(trackedOrder.delivery_fee || 0) === 0 ? 'FREE' : `PKR ${parseFloat(trackedOrder.delivery_fee).toLocaleString()}`}</span></div>
                      {parseFloat(trackedOrder.discount || 0) > 0 && (
                        <div><span>Discount</span><span>-PKR {parseFloat(trackedOrder.discount).toLocaleString()}</span></div>
                      )}
                      <div className="track-totals-grand">
                        <span>Final Total</span>
                        <span>PKR {parseFloat(trackedOrder.total).toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="track-shipping-box">
                      <div className="track-meta-label">SHIPPING ADDRESS</div>
                      <div><strong>{trackedOrder.shipping_name}</strong></div>
                      <div>{trackedOrder.shipping_address}</div>
                      <div>{trackedOrder.shipping_phone}</div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* ─── TAB 2: MY ORDERS ─── */}
        {activeTab === 'my-orders' && (
          <>
            <form className="track-search-card" onSubmit={handleLookupOrders}>
              <div className="track-search-grid">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Your Email Address *</label>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="email@example.com"
                    value={lookupEmail}
                    onChange={(e) => setLookupEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Phone Number (Optional)</label>
                  <input
                    type="tel"
                    className="form-input"
                    placeholder="03XX XXXXXXX"
                    value={lookupPhone}
                    onChange={(e) => setLookupPhone(e.target.value)}
                  />
                </div>
                <button type="submit" className="track-submit-btn" disabled={lookupLoading}>
                  {lookupLoading ? 'Loading...' : 'Find My Orders'}
                </button>
              </div>
              {lookupError && <div className="track-error">{lookupError}</div>}
            </form>

            {myOrders.length > 0 && (
              <div className="my-orders-list">
                {myOrders.map((o) => {
                  const isExpanded = expandedOrderId === o.id;
                  return (
                    <div key={o.id} className="my-order-card">
                      <div className="my-order-head">
                        <div>
                          <div className="track-order-id" style={{ fontSize: '1.15rem' }}>
                            {o.order_number || `#${o.id}`}
                          </div>
                          <div className="track-meta-sub">
                            {formatDate(o.created_at)} &bull; {(o.items || []).length} {(o.items || []).length === 1 ? 'item' : 'items'}
                          </div>
                        </div>
                        <div className="my-order-badges">
                          <span className={`track-status-pill status-${o.status}`}>{o.statusLabel}</span>
                          <span className="my-order-pay-pill">
                            Payment: {(o.payment_status || 'pending').toUpperCase()}
                          </span>
                          <strong className="my-order-total">PKR {parseFloat(o.total).toLocaleString()}</strong>
                        </div>
                      </div>

                      <div className="my-order-actions">
                        <button
                          type="button"
                          className="track-action-outline"
                          onClick={() => setExpandedOrderId(isExpanded ? null : o.id)}
                        >
                          {isExpanded ? 'Hide Details' : 'View Order Details'}
                        </button>
                        <button
                          type="button"
                          className="track-action-solid"
                          onClick={() => {
                            setOrderInput(o.order_number || String(o.id));
                            setEmailInput(o.customer_email || lookupEmail);
                            setTrackedOrder(o);
                            setActiveTab('track');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                        >
                          Track Order
                        </button>
                        <button
                          type="button"
                          className="track-action-outline"
                          onClick={() => handleDownloadInvoice(o.order_number || o.id, o.customer_email || lookupEmail)}
                        >
                          ⬇ Download Invoice
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="my-order-details-body">
                          {(o.items || []).map((item, idx) => (
                            <div key={item.id || idx} className="track-item-row">
                              <div>
                                <strong>{item.product_name}</strong> ({item.variant_name || 'Standard'}) &times; {item.quantity}
                              </div>
                              <div>PKR {(parseFloat(item.price) * item.quantity).toLocaleString()}</div>
                            </div>
                          ))}
                          <div className="track-meta-sub" style={{ marginTop: 10 }}>
                            Shipping to: <strong>{o.shipping_name}</strong> — {o.shipping_address} ({o.shipping_phone})
                          </div>
                          {o.tracking_number && (
                            <div className="track-meta-sub" style={{ marginTop: 4 }}>
                              Courier: <strong>{o.courier_name || 'Courier'}</strong> &bull; Tracking #: <strong>{o.tracking_number}</strong>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {myOrders.length === 0 && !lookupLoading && !lookupError && (
              <div className="track-empty-hint">
                Enter your email address above to view your past orders, track live delivery status, and download PDF invoices.
                <div style={{ marginTop: 14 }}>
                  <Link to="/products" className="track-action-outline">Explore Collection</Link>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

