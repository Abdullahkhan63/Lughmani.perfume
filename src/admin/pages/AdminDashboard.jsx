import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '../components/AdminLayout';
import RevenueDonut3DChart from '../components/RevenueDonut3DChart';
import { adminApi } from '../utils/adminApi';

function StatCard({ icon, value, label, color = '#C8A456' }) {
  return (
    <div className="admin-stat-card">
      <div className="admin-stat-icon" style={{ color }}>{icon}</div>
      <div className="admin-stat-value">{value}</div>
      <div className="admin-stat-label">{label}</div>
    </div>
  );
}

function StatusBadge({ status }) {
  return <span className={`admin-badge admin-badge-${status}`}>{status}</span>;
}

const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadStats = () => {
      adminApi.getDashboardStats()
        .then(d => { setData(d); setLoading(false); })
        .catch(err => { setError(err.message); setLoading(false); });
    };
    loadStats();
    const timer = setInterval(loadStats, 8000);
    return () => clearInterval(timer);
  }, []);

  if (loading) return (
    <AdminLayout title="Dashboard">
      <div className="admin-loading"><div className="admin-spinner" /> Loading dashboard...</div>
    </AdminLayout>
  );

  if (error) return (
    <AdminLayout title="Dashboard">
      <div className="admin-alert admin-alert-error">{error}</div>
    </AdminLayout>
  );

  const { stats, recentOrders = [], lowStockProducts = [], monthlyRevenue = [], ordersByStatus = [] } = data || {};
  const pendingOrders = recentOrders.filter((o) => String(o.status || '').toLowerCase() === 'pending');

  return (
    <AdminLayout title="Dashboard">
      {/* Live Pending / New Orders Notification Banner */}
      {pendingOrders.length > 0 && (
        <div className="admin-pending-banner">
          <div className="admin-pending-banner-left">
            <span className="admin-pending-pulse" />
            <div>
              <div className="admin-pending-title">
                🔔 You have {pendingOrders.length} New Pending {pendingOrders.length === 1 ? 'Order' : 'Orders'}!
              </div>
              <div className="admin-pending-sub">
                Latest: <strong>#{pendingOrders[0].order_number || pendingOrders[0].id}</strong> from{' '}
                <strong>{pendingOrders[0].shipping_name || pendingOrders[0].customer_name || 'Guest'}</strong> — PKR{' '}
                {Number(pendingOrders[0].total || 0).toLocaleString()}
              </div>
            </div>
          </div>
          <Link to="/admin/orders" className="admin-btn admin-btn-primary admin-btn-sm">
            Review Orders →
          </Link>
        </div>
      )}

      {/* Stats */}
      <div className="admin-stats-grid">
        <StatCard
          label="Active Products"
          value={stats?.totalProducts ?? 0}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>}
        />
        <StatCard
          label="Total Orders"
          value={stats?.totalOrders ?? 0}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/></svg>}
          color="#3498DB"
        />
        <StatCard
          label="Customers"
          value={stats?.totalCustomers ?? 0}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>}
          color="#2ECC71"
        />
        <StatCard
          label="Total Revenue (PKR)"
          value={`PKR ${(stats?.totalRevenue ?? 0).toLocaleString()}`}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>}
          color="#E8C873"
        />
      </div>

      <div className="admin-grid-2" style={{ gap: '20px' }}>
        {/* Recent Orders */}
        <div className="admin-card">
          <div className="admin-card-header">
            <span className="admin-card-title">Recent Orders</span>
            <Link to="/admin/orders" className="admin-btn admin-btn-ghost admin-btn-sm">View All</Link>
          </div>
          {recentOrders.length === 0 ? (
            <div className="admin-empty"><div className="admin-empty-icon">📦</div><div className="admin-empty-text">No orders yet</div></div>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Customer</th>
                    <th>Total</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map(order => (
                    <tr key={order.id}>
                      <td>
                        <Link to={`/admin/orders/${order.id}`} className="admin-text-gold">#{order.id}</Link>
                      </td>
                      <td>{order.customer_name || order.shipping_name}</td>
                      <td>PKR {parseFloat(order.total).toLocaleString()}</td>
                      <td><StatusBadge status={order.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Low Stock + Order Status */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Order Status Breakdown */}
          <div className="admin-card">
            <div className="admin-card-header">
              <span className="admin-card-title">Orders by Status</span>
            </div>
            {ordersByStatus.length === 0 ? (
              <div className="admin-text-muted">No data yet</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {ordersByStatus.map(row => (
                  <div key={row.status} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <StatusBadge status={row.status} />
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{row.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Low Stock Alert */}
          {lowStockProducts.length > 0 && (
            <div className="admin-card">
              <div className="admin-card-header">
                <span className="admin-card-title">⚠️ Low Stock</span>
                <Link to="/admin/products" className="admin-btn admin-btn-ghost admin-btn-sm">Manage</Link>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {lowStockProducts.map(p => (
                  <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--admin-border)' }}>
                    <span style={{ fontSize: '0.875rem', color: 'var(--text-primary)' }}>{p.name}</span>
                    <span className="admin-badge admin-badge-cancelled">{p.stock} left</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Highcharts 3D Pie Donut — Monthly Revenue */}
      {monthlyRevenue.length > 0 && (
        <div className="admin-card" style={{ marginTop: '20px' }}>
          <RevenueDonut3DChart monthlyRevenue={monthlyRevenue} />
        </div>
      )}
    </AdminLayout>
  );
}
