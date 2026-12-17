import React, { useEffect, useState } from 'react';
import AdminLayout from '../components/AdminLayout';
import { adminApi } from '../utils/adminApi';

export default function AdminCustomers() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadCustomers = async () => {
    setLoading(true);
    try {
      const res = await adminApi.getCustomers({ page, limit: 15, search });
      setCustomers(res.customers || []);
      setTotalPages(res.totalPages || 1);
      setTotal(res.total || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, [page]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    loadCustomers();
  };

  const openCustomerDetail = async (id) => {
    setDetailLoading(true);
    try {
      const data = await adminApi.getCustomer(id);
      setSelectedCustomer(data);
    } catch (err) {
      alert('Failed to load customer details: ' + err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <AdminLayout title="Customers">
      <div className="admin-page-header">
        <div>
          <h2 className="admin-page-title">Customer Management</h2>
          <p className="admin-page-desc">View registered customers, their lifetime spending, and order history.</p>
        </div>
        <div style={{ color: 'var(--admin-text-muted)', fontSize: '0.88rem' }}>
          Total Customers: <strong style={{ color: 'var(--admin-gold)' }}>{total}</strong>
        </div>
      </div>

      {error && <div className="admin-alert admin-alert-danger">{error}</div>}

      {/* Filter / Search Bar */}
      <div className="admin-card" style={{ marginBottom: '1.5rem' }}>
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '240px' }}>
            <input
              type="text"
              className="admin-input"
              placeholder="Search by name, email, or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button type="submit" className="admin-btn admin-btn-primary">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            Search
          </button>
          {search && (
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={() => {
                setSearch('');
                setPage(1);
                setTimeout(loadCustomers, 0);
              }}
            >
              Clear
            </button>
          )}
        </form>
      </div>

      {/* Customers Table */}
      <div className="admin-card">
        {loading ? (
          <div className="admin-loading-container">
            <div className="admin-spinner"></div>
            <span>Loading customers...</span>
          </div>
        ) : customers.length === 0 ? (
          <div className="admin-empty-state">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
            <h3>No customers found</h3>
            <p>Customers will appear here once they register or place orders.</p>
          </div>
        ) : (
          <>
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Contact</th>
                    <th>Address</th>
                    <th>Orders</th>
                    <th>Total Spent</th>
                    <th>Joined</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <div
                            style={{
                              width: '36px',
                              height: '36px',
                              borderRadius: '50%',
                              background: 'rgba(200, 164, 86, 0.15)',
                              border: '1px solid var(--admin-gold)',
                              color: 'var(--admin-gold)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 600,
                              fontSize: '0.85rem'
                            }}
                          >
                            {c.name ? c.name.charAt(0).toUpperCase() : 'U'}
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, color: 'var(--admin-text-main)' }}>{c.name || 'Anonymous'}</div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>ID #{c.id}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div>{c.email}</div>
                        {c.phone && <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>{c.phone}</div>}
                      </td>
                      <td style={{ maxWidth: '200px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {c.address || <span style={{ color: 'var(--admin-text-muted)' }}>—</span>}
                      </td>
                      <td>
                        <span className="admin-badge admin-badge-info">
                          {c.order_count} {c.order_count === 1 ? 'order' : 'orders'}
                        </span>
                      </td>
                      <td style={{ fontWeight: 600, color: 'var(--admin-gold)' }}>
                        Rs. {Number(c.total_spent || 0).toLocaleString()}
                      </td>
                      <td style={{ fontSize: '0.82rem', color: 'var(--admin-text-muted)' }}>
                        {c.created_at ? new Date(c.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          className="admin-btn admin-btn-sm admin-btn-secondary"
                          onClick={() => openCustomerDetail(c.id)}
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="admin-pagination">
                <button
                  className="admin-page-btn"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <span className="admin-page-info">Page {page} of {totalPages}</span>
                <button
                  className="admin-page-btn"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Customer Detail Modal */}
      {selectedCustomer && (
        <div className="admin-modal-overlay" onClick={() => setSelectedCustomer(null)}>
          <div
            className="admin-modal"
            style={{ maxWidth: '700px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-header">
              <h3>Customer Profile</h3>
              <button className="admin-modal-close" onClick={() => setSelectedCustomer(null)}>×</button>
            </div>
            <div className="admin-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem', padding: '1rem', background: 'var(--admin-surface-2)', borderRadius: '8px' }}>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>Full Name</div>
                  <div style={{ fontWeight: 600, color: 'var(--admin-text-main)' }}>{selectedCustomer.name}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>Email</div>
                  <div style={{ color: 'var(--admin-text-main)' }}>{selectedCustomer.email}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>Phone</div>
                  <div style={{ color: 'var(--admin-text-main)' }}>{selectedCustomer.phone || 'N/A'}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>Address</div>
                  <div style={{ color: 'var(--admin-text-main)' }}>{selectedCustomer.address || 'N/A'}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>Total Orders</div>
                  <div style={{ fontWeight: 600, color: 'var(--admin-text-main)' }}>{selectedCustomer.order_count || 0}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)' }}>Lifetime Spend</div>
                  <div style={{ fontWeight: 600, color: 'var(--admin-gold)' }}>
                    Rs. {Number(selectedCustomer.total_spent || 0).toLocaleString()}
                  </div>
                </div>
              </div>

              <h4 style={{ color: 'var(--admin-gold)', marginBottom: '0.75rem', fontSize: '1rem' }}>Order History</h4>
              {!selectedCustomer.orders || selectedCustomer.orders.length === 0 ? (
                <p style={{ color: 'var(--admin-text-muted)', fontSize: '0.88rem' }}>No orders placed yet.</p>
              ) : (
                <div className="admin-table-container">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Order #</th>
                        <th>Date</th>
                        <th>Status</th>
                        <th>Payment</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedCustomer.orders.map((o) => (
                        <tr key={o.id}>
                          <td style={{ fontWeight: 600 }}>#{o.id}</td>
                          <td style={{ fontSize: '0.82rem', color: 'var(--admin-text-muted)' }}>
                            {new Date(o.created_at).toLocaleDateString()}
                          </td>
                          <td>
                            <span className={`admin-badge admin-badge-${o.status}`}>
                              {o.status}
                            </span>
                          </td>
                          <td>{o.payment_method || 'COD'}</td>
                          <td style={{ fontWeight: 600, color: 'var(--admin-gold)' }}>
                            Rs. {Number(o.total).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-btn admin-btn-secondary"
                onClick={() => setSelectedCustomer(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
