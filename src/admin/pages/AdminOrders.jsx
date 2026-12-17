import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminLayout from '../components/AdminLayout';
import { adminApi } from '../utils/adminApi';

const ORDER_STATUSES = [
  { key: 'order_placed', label: 'Order Placed' },
  { key: 'order_confirmed', label: 'Order Confirmed' },
  { key: 'processing', label: 'Processing' },
  { key: 'packed', label: 'Packed' },
  { key: 'dispatched', label: 'Dispatched' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'returned', label: 'Returned' },
  { key: 'refunded', label: 'Refunded' }
];

const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];

function getStatusLabel(key) {
  const found = ORDER_STATUSES.find(s => s.key === key);
  return found ? found.label : (key || 'Order Placed');
}

function getBadgeStyle(status) {
  switch (status) {
    case 'delivered': return { background: 'rgba(21,128,61,0.14)', color: '#15803D', border: '1px solid rgba(21,128,61,0.28)' };
    case 'out_for_delivery': return { background: 'rgba(4,120,87,0.14)', color: '#047857', border: '1px solid rgba(4,120,87,0.28)' };
    case 'dispatched': return { background: 'rgba(29,78,216,0.12)', color: '#1D4ED8', border: '1px solid rgba(29,78,216,0.26)' };
    case 'packed':
    case 'processing':
    case 'order_confirmed': return { background: 'rgba(184,146,106,0.18)', color: '#9C784E', border: '1px solid rgba(184,146,106,0.35)' };
    case 'cancelled': return { background: 'rgba(185,28,28,0.12)', color: '#B91C1C', border: '1px solid rgba(185,28,28,0.26)' };
    case 'returned':
    case 'refunded': return { background: 'rgba(146,64,14,0.12)', color: '#92400E', border: '1px solid rgba(146,64,14,0.26)' };
    default: return { background: 'rgba(100,116,139,0.14)', color: '#475569', border: '1px solid rgba(100,116,139,0.28)' };
  }
}

function StatusBadge({ status }) {
  return (
    <span
      className="admin-badge"
      style={{ ...getBadgeStyle(status), textTransform: 'capitalize', fontWeight: 600 }}
    >
      {getStatusLabel(status)}
    </span>
  );
}

function OrderDetail({ orderId, onClose }) {
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const [status, setStatus] = useState('order_placed');
  const [paymentStatus, setPaymentStatus] = useState('pending');
  const [courierName, setCourierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [estimatedDeliveryDate, setEstimatedDeliveryDate] = useState('');
  const [note, setNote] = useState('');

  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const loadOrder = () => {
    setLoading(true);
    adminApi.getOrder(orderId)
      .then(o => {
        setOrder(o);
        setStatus(o.status || 'order_placed');
        setPaymentStatus(o.payment_status || 'pending');
        setCourierName(o.courier_name || '');
        setTrackingNumber(o.tracking_number || '');
        setEstimatedDeliveryDate(o.estimated_delivery_date || '');
        setLoading(false);
      })
      .catch(err => { setError(err.message); setLoading(false); });
  };

  useEffect(() => { loadOrder(); }, [orderId]);

  const handleUpdate = async (overrides = {}) => {
    setUpdating(true); setError(''); setSuccess('');
    try {
      const payload = {
        status: overrides.status ?? status,
        payment_status: overrides.payment_status ?? paymentStatus,
        courier_name: courierName.trim(),
        tracking_number: trackingNumber.trim(),
        estimated_delivery_date: estimatedDeliveryDate.trim(),
        note: (overrides.note ?? note).trim()
      };
      const res = await adminApi.updateOrderStatus(orderId, payload);
      setStatus(res.status);
      setPaymentStatus(res.payment_status);
      setNote('');
      const emailInfo = res.notifications?.statusEmail?.email || res.notifications?.paymentEmail?.email;
      if (emailInfo?.previewUrl) {
        setSuccess(`Order updated! Email generated in Preview Mode (add SMTP_USER & SMTP_PASS in .env for real Gmail delivery).`);
      } else if (emailInfo?.success && !emailInfo?.skipped) {
        setSuccess('Order updated! Live email notification sent to customer and tracking updated.');
      } else if (emailInfo?.skipped) {
        setSuccess('Order updated! Customer tracking updated (notification for this status was already sent).');
      } else {
        setSuccess('Order updated! Customer live tracking has been updated.');
      }
      loadOrder();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdating(false);
    }
  };

  const handleInvoice = async (inline = false) => {
    setDownloading(true);
    setError('');
    try {
      const fname = `${order?.invoice_number || `INV-${orderId}`}.pdf`;
      await adminApi.downloadOrderInvoice(orderId, { inline, filename: fname });
    } catch (err) {
      setError(err.message);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="admin-modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="admin-modal admin-modal-lg" style={{ maxWidth: '820px' }}>
        <div className="admin-modal-header">
          <div>
            <span className="admin-modal-title">
              {order?.order_number || `Order #${orderId}`}
            </span>
            {order?.invoice_number && (
              <span style={{ marginLeft: '12px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Invoice: {order.invoice_number}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {order && (
              <>
                <button
                  type="button"
                  className="admin-btn admin-btn-ghost admin-btn-sm"
                  disabled={downloading}
                  onClick={() => handleInvoice(false)}
                >
                  ⬇ PDF Invoice
                </button>
                <button
                  type="button"
                  className="admin-btn admin-btn-ghost admin-btn-sm"
                  disabled={downloading}
                  onClick={() => handleInvoice(true)}
                >
                  🖨 Print
                </button>
              </>
            )}
            <button className="admin-modal-close" onClick={onClose}>✕</button>
          </div>
        </div>

        <div className="admin-modal-body" style={{ maxHeight: '80vh', overflowY: 'auto' }}>
          {loading ? <div className="admin-loading"><div className="admin-spinner" /></div> : null}
          {error && <div className="admin-alert admin-alert-error">{error}</div>}
          {success && <div className="admin-alert admin-alert-success">{success}</div>}

          {order && (
            <>
              {/* Customer & Shipping Info */}
              <div className="admin-grid-2">
                <div>
                  <div className="admin-section-title" style={{ marginBottom: 10 }}>Customer</div>
                  <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.75 }}>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{order.customer_name || order.shipping_name}</div>
                    <div>{order.customer_email || 'No email provided'}</div>
                    <div>{order.customer_phone || order.shipping_phone}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                      Placed: {new Date(order.created_at).toLocaleString()}
                    </div>
                  </div>
                </div>
                <div>
                  <div className="admin-section-title" style={{ marginBottom: 10 }}>Shipping & Payment</div>
                  <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.75 }}>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{order.shipping_name}</div>
                    <div>{order.shipping_address}</div>
                    <div>{order.shipping_phone}</div>
                    <div style={{ marginTop: 4 }}>
                      Method: <strong>{(order.payment_method || 'cod').toUpperCase()}</strong> &bull; Status: <StatusBadge status={order.status} />
                    </div>
                  </div>
                </div>
              </div>

              <hr className="admin-divider" />

              {/* Ordered Items */}
              <div className="admin-section-title" style={{ marginBottom: 10 }}>Ordered Perfumes</div>
              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Variant</th>
                      <th>Qty</th>
                      <th>Unit Price</th>
                      <th>Line Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(order.items || []).map(item => (
                      <tr key={item.id}>
                        <td style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{item.product_name}</td>
                        <td>{item.variant_name || 'Standard'}</td>
                        <td>{item.quantity}</td>
                        <td>PKR {parseFloat(item.price).toLocaleString()}</td>
                        <td>PKR {(parseFloat(item.price) * item.quantity).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '14px' }}>
                <div style={{ minWidth: '240px', fontSize: '0.88rem', lineHeight: 1.9 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                    <span>Subtotal:</span>
                    <span>PKR {parseFloat(order.subtotal ?? order.total).toLocaleString()}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                    <span>Delivery Charges:</span>
                    <span>{parseFloat(order.delivery_fee || 0) === 0 ? 'FREE' : `PKR ${parseFloat(order.delivery_fee).toLocaleString()}`}</span>
                  </div>
                  {parseFloat(order.discount || 0) > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#15803D' }}>
                      <span>Discount:</span>
                      <span>-PKR {parseFloat(order.discount).toLocaleString()}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-subtle)', paddingTop: '6px', marginTop: '6px', fontSize: '1.05rem', fontWeight: 700, color: 'var(--gold)' }}>
                    <span>Grand Total:</span>
                    <span>PKR {parseFloat(order.total).toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <hr className="admin-divider" />

              {/* Status & Shipment Management */}
              <div className="admin-section-title" style={{ marginBottom: 12 }}>Manage Status &amp; Shipment Tracking</div>
              <div className="admin-form-row admin-form-row-2">
                <div className="admin-form-group">
                  <label className="admin-label">Order Status</label>
                  <select className="admin-select" value={status} onChange={e => setStatus(e.target.value)}>
                    {ORDER_STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                  </select>
                </div>
                <div className="admin-form-group">
                  <label className="admin-label">Payment Status</label>
                  <select className="admin-select" value={paymentStatus} onChange={e => setPaymentStatus(e.target.value)}>
                    {PAYMENT_STATUSES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                  </select>
                </div>
              </div>

              <div className="admin-form-row admin-form-row-3">
                <div className="admin-form-group">
                  <label className="admin-label">Courier Company</label>
                  <input
                    className="admin-input"
                    value={courierName}
                    onChange={e => setCourierName(e.target.value)}
                    placeholder="e.g. TCS, Leopards, Trax"
                  />
                </div>
                <div className="admin-form-group">
                  <label className="admin-label">Tracking Number</label>
                  <input
                    className="admin-input"
                    value={trackingNumber}
                    onChange={e => setTrackingNumber(e.target.value)}
                    placeholder="e.g. TCS-88392014"
                  />
                </div>
                <div className="admin-form-group">
                  <label className="admin-label">Estimated Delivery Date</label>
                  <input
                    className="admin-input"
                    value={estimatedDeliveryDate}
                    onChange={e => setEstimatedDeliveryDate(e.target.value)}
                    placeholder="e.g. Dec 21, 2026"
                  />
                </div>
              </div>

              <div className="admin-form-group">
                <label className="admin-label">Status Update Note (Optional — shown on customer tracking &amp; email)</label>
                <input
                  className="admin-input"
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  placeholder="e.g. Dispatched from Karachi warehouse via TCS Express"
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-primary"
                  onClick={() => handleUpdate()}
                  disabled={updating}
                >
                  {updating ? 'Saving & Notifying...' : 'Save Changes & Notify Customer'}
                </button>

                {order.status !== 'cancelled' && order.status !== 'delivered' && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-ghost admin-btn-sm"
                    style={{ color: '#B91C1C', borderColor: 'rgba(185,28,28,0.3)' }}
                    disabled={updating}
                    onClick={() => handleUpdate({ status: 'cancelled', note: 'Order cancelled by Admin.' })}
                  >
                    Cancel Order
                  </button>
                )}

                {order.status === 'delivered' && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-ghost admin-btn-sm"
                    style={{ color: '#B91C1C', borderColor: 'rgba(185,28,28,0.35)' }}
                    disabled={updating}
                    onClick={async () => {
                      if (!window.confirm(`Clear delivered order ${order.order_number || `#${order.id}`}?`)) return;
                      setUpdating(true);
                      try {
                        await adminApi.deleteOrder(order.id);
                        onClose();
                      } catch (err) {
                        setError(err.message);
                        setUpdating(false);
                      }
                    }}
                  >
                    🗑 Clear Delivered Order
                  </button>
                )}

                {order.status !== 'refunded' && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-ghost admin-btn-sm"
                    style={{ color: '#92400E', borderColor: 'rgba(146,64,14,0.3)' }}
                    disabled={updating}
                    onClick={() => handleUpdate({ status: 'refunded', payment_status: 'refunded', note: 'Refund processed by Admin.' })}
                  >
                    Process Refund
                  </button>
                )}
              </div>

              {/* Order Status History */}
              {Array.isArray(order.history) && order.history.length > 0 && (
                <>
                  <hr className="admin-divider" />
                  <div className="admin-section-title" style={{ marginBottom: 12 }}>Order Status History</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {order.history.map((h) => (
                      <div
                        key={h.id}
                        style={{
                          padding: '10px 14px',
                          borderRadius: '6px',
                          border: '1px solid var(--border-subtle)',
                          background: 'rgba(184,146,106,0.04)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '12px',
                          flexWrap: 'wrap'
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                            {h.statusLabel || getStatusLabel(h.status)}
                          </div>
                          {h.note && <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 2 }}>{h.note}</div>}
                          {(h.courier_name || h.tracking_number) && (
                            <div style={{ fontSize: '0.78rem', color: 'var(--gold)', marginTop: 3 }}>
                              {h.courier_name ? `Courier: ${h.courier_name}` : ''}
                              {h.courier_name && h.tracking_number ? ' • ' : ''}
                              {h.tracking_number ? `Tracking: ${h.tracking_number}` : ''}
                            </div>
                          )}
                        </div>
                        <div style={{ textAlign: 'right', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                          <div>{new Date(h.created_at).toLocaleString()}</div>
                          <div>by {h.updated_by || 'System'}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* Email Notification Log */}
              {Array.isArray(order.notifications) && order.notifications.length > 0 && (
                <>
                  <hr className="admin-divider" />
                  <div className="admin-section-title" style={{ marginBottom: 10 }}>Automated Email Log</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {order.notifications.map((n, idx) => (
                      <span
                        key={idx}
                        style={{
                          fontSize: '0.75rem',
                          padding: '4px 10px',
                          borderRadius: '999px',
                          background: n.status === 'sent' ? 'rgba(21,128,61,0.12)' : 'rgba(185,28,28,0.12)',
                          color: n.status === 'sent' ? '#15803D' : '#B91C1C',
                          border: '1px solid currentColor'
                        }}
                      >
                        {n.event_key.replace(/^event_/, '').replace(/_/g, ' ')} — {n.status}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminOrders() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [filterStatus, setFilterStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [viewOrderId, setViewOrderId] = useState(() => {
    const qId = parseInt(searchParams.get('orderId') || '', 10);
    return isNaN(qId) ? null : qId;
  });

  useEffect(() => {
    const qId = parseInt(searchParams.get('orderId') || '', 10);
    if (!isNaN(qId) && qId > 0) {
      setViewOrderId(qId);
    }
  }, [searchParams]);

  const load = async (p = page) => {
    setLoading(true);
    try {
      const params = { page: p, limit: 15 };
      if (filterStatus) params.status = filterStatus;
      if (search) params.search = search;
      if (dateFrom) params.dateFrom = dateFrom;
      if (dateTo) params.dateTo = dateTo;
      const data = await adminApi.getOrders(params);
      setOrders(data.orders || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(1); setPage(1); }, [filterStatus, search, dateFrom, dateTo]);
  useEffect(() => { load(page); }, [page]);

  const handleClearSingleOrder = async (o) => {
    if (!window.confirm(`Clear delivered order ${o.order_number || `#${o.id}`}?`)) return;
    try {
      await adminApi.deleteOrder(o.id);
      load(page);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleClearAllDelivered = async () => {
    if (!window.confirm('Clear ALL delivered orders permanently?')) return;
    try {
      const res = await adminApi.clearDeliveredOrders();
      alert(res.message || 'Delivered orders cleared.');
      load(1);
      setPage(1);
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <AdminLayout title="Orders">
      <div className="admin-filters" style={{ flexWrap: 'wrap', gap: '10px' }}>
        <div className="admin-search" style={{ flex: '1 1 240px' }}>
          <span className="admin-search-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          </span>
          <input
            className="admin-input"
            placeholder="Search Order ID, name, email, or phone..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <select className="admin-select admin-filter-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">All Statuses</option>
          {ORDER_STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>

        <input
          type="date"
          className="admin-input"
          style={{ width: '155px' }}
          value={dateFrom}
          onChange={e => setDateFrom(e.target.value)}
          title="Filter From Date"
        />
        <input
          type="date"
          className="admin-input"
          style={{ width: '155px' }}
          value={dateTo}
          onChange={e => setDateTo(e.target.value)}
          title="Filter To Date"
        />
        {(filterStatus || search || dateFrom || dateTo) && (
          <button
            type="button"
            className="admin-btn admin-btn-ghost admin-btn-sm"
            onClick={() => { setFilterStatus(''); setSearch(''); setDateFrom(''); setDateTo(''); }}
          >
            Reset
          </button>
        )}

        <button
          type="button"
          className="admin-btn admin-btn-ghost admin-btn-sm"
          style={{ color: '#B91C1C', borderColor: 'rgba(185,28,28,0.3)', marginLeft: 'auto' }}
          onClick={handleClearAllDelivered}
        >
          🗑 Clear Delivered Orders
        </button>
      </div>

      <div className="admin-card" style={{ padding: 0 }}>
        <div className="admin-table-wrapper">
          {loading ? (
            <div className="admin-loading"><div className="admin-spinner" /> Loading...</div>
          ) : orders.length === 0 ? (
            <div className="admin-empty"><div className="admin-empty-icon">📋</div><div>No orders found</div></div>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Payment</th>
                  <th>Tracking</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map(o => (
                  <tr key={o.id}>
                    <td className="admin-text-gold" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {o.order_number || `#${o.id}`}
                    </td>
                    <td>
                      <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{o.customer_name || o.shipping_name}</div>
                      {o.customer_email && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{o.customer_email}</div>}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{o.shipping_phone}</td>
                    <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>PKR {parseFloat(o.total).toLocaleString()}</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td>
                      <span className={`admin-badge ${o.payment_status === 'paid' ? 'admin-badge-paid' : 'admin-badge-unpaid'}`}>
                        {o.payment_status || 'pending'}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      {o.tracking_number ? (
                        <>
                          <div>{o.courier_name || 'Courier'}</div>
                          <div style={{ fontFamily: 'monospace', color: 'var(--gold)' }}>{o.tracking_number}</div>
                        </>
                      ) : '—'}
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {new Date(o.created_at).toLocaleDateString()}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => setViewOrderId(o.id)}>
                          Manage
                        </button>
                        <button
                          className="admin-btn admin-btn-ghost admin-btn-sm"
                          title="Download PDF Invoice"
                          onClick={() => adminApi.downloadOrderInvoice(o.id, { filename: `${o.invoice_number || `INV-${o.id}`}.pdf` })}
                        >
                          PDF
                        </button>
                        {o.status === 'delivered' && (
                          <button
                            className="admin-btn admin-btn-ghost admin-btn-sm"
                            style={{ color: '#B91C1C' }}
                            title="Clear Delivered Order"
                            onClick={() => handleClearSingleOrder(o)}
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {totalPages > 1 && (
          <div className="admin-pagination">
            <span>Showing {orders.length} of {total} orders</span>
            <div className="admin-pagination-controls">
              <button className="admin-page-btn" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>‹</button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                const p = i + Math.max(1, page - 2);
                if (p > totalPages) return null;
                return <button key={p} className={`admin-page-btn ${p === page ? 'active' : ''}`} onClick={() => setPage(p)}>{p}</button>;
              })}
              <button className="admin-page-btn" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>›</button>
            </div>
          </div>
        )}
      </div>

      {viewOrderId && (
        <OrderDetail
          orderId={viewOrderId}
          onClose={() => {
            setViewOrderId(null);
            if (searchParams.get('orderId')) {
              searchParams.delete('orderId');
              setSearchParams(searchParams, { replace: true });
            }
            load(page);
          }}
        />
      )}
    </AdminLayout>
  );
}
