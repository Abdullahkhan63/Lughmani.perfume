import React, { useState, useEffect, useRef } from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { io } from 'socket.io-client';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useTheme } from '../../context/ThemeContext';
import { adminApi } from '../utils/adminApi';
import {
  getNotificationPrefs,
  playNotificationSound,
  unlockAudioPlayback,
  showDesktopNotification,
  requestDesktopPermission,
  isPushSupported,
  getCurrentPushSubscription,
  enableMobilePushNotifications
} from '../utils/notificationSound';

const SETTINGS_SUBITEMS = [
  { tab: 'hero', label: 'Hero & Buttons' },
  { tab: 'banners', label: 'Editorial Banners' },
  { tab: 'scent-finder', label: 'Scent Finder' },
  { tab: 'olfactory', label: 'Olfactory Layers' },
  { tab: 'product-details', label: 'Product Details' },
  { tab: 'delivery', label: 'Delivery & Discounts' },
  { tab: 'store', label: 'Store & Notifications' },
  { tab: 'accounts', label: 'Admin Accounts' }
];

const navItems = [
  {
    section: 'Overview',
    items: [
      {
        path: '/admin', label: 'Dashboard', exact: true,
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
        )
      },
    ]
  },
  {
    section: 'Store',
    items: [
      {
        path: '/admin/products', label: 'Products',
        icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
      },
      {
        path: '/admin/categories', label: 'Categories',
        icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h7"/></svg>
      },
      {
        path: '/admin/orders', label: 'Orders',
        icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
      },
      {
        path: '/admin/customers', label: 'Customers',
        icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
      },
    ]
  },
  {
    section: 'System',
    items: [
      {
        path: '/admin/settings', label: 'Settings',
        icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.07 4.93A10 10 0 0 0 4.93 19.07M19.07 4.93A10 10 0 0 1 4.93 19.07"/><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
      },
    ]
  }
];

function getNotifIcon(type) {
  switch (type) {
    case 'order_cancelled': return '❌';
    case 'payment_received': return '💰';
    case 'admin_alert': return '⚠️';
    default: return '🛍️';
  }
}

function formatStatus(status) {
  if (!status) return 'Order Placed';
  return String(status).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function AdminLayout({ children, title }) {
  const { admin, adminLogout } = useAdminAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsHovered, setSettingsHovered] = useState(false);

  // Real-Time Socket.IO Notification Center State
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toastNotif, setToastNotif] = useState(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [showAllModal, setShowAllModal] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushStatusMsg, setPushStatusMsg] = useState('');

  // Auto-check existing mobile push subscription (and keep server synced if permission already granted)
  useEffect(() => {
    if (!isPushSupported()) return;
    getCurrentPushSubscription().then((sub) => {
      if (sub) {
        setPushSubscribed(true);
        adminApi.subscribePush(sub.toJSON()).catch(() => {});
      } else if (Notification.permission === 'granted') {
        enableMobilePushNotifications(adminApi)
          .then(() => setPushSubscribed(true))
          .catch(() => {});
      }
    });

    const onSwMsg = (event) => {
      if (event.data?.type === 'LUGHMANI_PUSH_RECEIVED') {
        playNotificationSound('new_order', getNotificationPrefs());
        fetchNotifications();
      }
    };
    navigator.serviceWorker?.addEventListener('message', onSwMsg);
    return () => navigator.serviceWorker?.removeEventListener('message', onSwMsg);
  }, []);

  const handleEnableMobilePush = async () => {
    setPushBusy(true);
    setPushStatusMsg('');
    try {
      await enableMobilePushNotifications(adminApi);
      setPushSubscribed(true);
      setAudioBlocked(false);
      await playNotificationSound('new_order', getNotificationPrefs());
      setPushStatusMsg('✓ Mobile lock-screen alerts enabled!');
      setTimeout(() => setPushStatusMsg(''), 4000);
    } catch (err) {
      setPushStatusMsg(err.message || 'Could not enable mobile alerts.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestMobilePush = async () => {
    setPushBusy(true);
    setPushStatusMsg('');
    try {
      await unlockAudioPlayback();
      const res = await adminApi.sendTestPush();
      await playNotificationSound('new_order', getNotificationPrefs());
      setPushStatusMsg(res.message || '✓ Test alert sent to your phone!');
      setTimeout(() => setPushStatusMsg(''), 4000);
    } catch (err) {
      setPushStatusMsg(err.message || 'Failed to send test alert.');
    } finally {
      setPushBusy(false);
    }
  };

  const playedNotifIdsRef = useRef(new Set());
  const seenNotifIdsRef = useRef(new Set());
  const initializedRef = useRef(false);
  const toastTimerRef = useRef(null);

  const triggerIncomingAlert = async (notif) => {
    const prefs = getNotificationPrefs();
    if (notif.type === 'new_order' && !prefs.newOrderAlerts) return;

    setToastNotif(notif);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastNotif(null), 12000);

    if (!playedNotifIdsRef.current.has(notif.id)) {
      playedNotifIdsRef.current.add(notif.id);
      const res = await playNotificationSound(notif.type || 'new_order', prefs);
      if (res.blocked) setAudioBlocked(true);
    }

    showDesktopNotification(notif, (orderId) => {
      navigate(`/admin/orders?orderId=${orderId}`);
    });
  };

  // Load persisted notifications from Neon DB (also serves as serverless fallback on Vercel)
  const fetchNotifications = async (alertOnNew = false) => {
    try {
      const data = await adminApi.getNotifications(50);
      const list = data.notifications || [];
      setNotifications(list);
      setUnreadCount(data.unreadCount || 0);

      if (!initializedRef.current) {
        list.forEach((n) => seenNotifIdsRef.current.add(n.id));
        initializedRef.current = true;
        return;
      }

      if (alertOnNew) {
        const freshUnread = list.filter((n) => !n.is_read && !seenNotifIdsRef.current.has(n.id));
        list.forEach((n) => seenNotifIdsRef.current.add(n.id));
        if (freshUnread.length > 0) {
          triggerIncomingAlert(freshUnread[0]);
        }
      } else {
        list.forEach((n) => seenNotifIdsRef.current.add(n.id));
      }
    } catch {
      // Ignore transient errors
    }
  };

  // Serverless fallback polling when Socket.IO is unavailable (e.g. on Vercel)
  useEffect(() => {
    if (socketConnected) return;
    const pollId = setInterval(() => fetchNotifications(true), 10000);
    return () => clearInterval(pollId);
  }, [socketConnected]);

  // Unlock audio on first admin click anywhere so ringtones play reliably
  useEffect(() => {
    const onFirstGesture = () => {
      unlockAudioPlayback().then((ok) => {
        if (ok) setAudioBlocked(false);
      });
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true });
    return () => window.removeEventListener('pointerdown', onFirstGesture);
  }, []);

  // Connect to authenticated Socket.IO real-time channel
  useEffect(() => {
    fetchNotifications();

    const token = localStorage.getItem('adminToken');
    if (!token) return;

    const isLocalHost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const socketUrl = isLocalHost
      ? undefined
      : (import.meta.env.VITE_API_URL || 'https://lughmani-perfume.onrender.com');

    const socket = io(socketUrl, {
      auth: { token },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1500,
      reconnectionDelayMax: 6000
    });

    socket.on('connect', () => {
      setSocketConnected(true);
      fetchNotifications();
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('admin:notification', async (notif) => {
      if (!notif || !notif.id) return;

      // Deduplicate in UI state
      setNotifications((prev) => {
        if (prev.some((n) => n.id === notif.id)) return prev;
        return [notif, ...prev].slice(0, 60);
      });
      setUnreadCount((c) => c + 1);

      const prefs = getNotificationPrefs();
      if (notif.type === 'new_order' && !prefs.newOrderAlerts) return;

      // Show instant popup notification
      setToastNotif(notif);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToastNotif(null), 12000);

      // Play distinct ringtone/sound only once per notification ID
      if (!playedNotifIdsRef.current.has(notif.id)) {
        playedNotifIdsRef.current.add(notif.id);
        const res = await playNotificationSound(notif.type || 'new_order', prefs);
        if (res.blocked) {
          setAudioBlocked(true);
        }
      }

      // Desktop browser notification when permitted
      showDesktopNotification(notif, (orderId) => {
        navigate(`/admin/orders?orderId=${orderId}`);
      });
    });

    // Multi-tab / multi-admin sync events
    socket.on('admin:notification:read', ({ id }) => {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    });

    socket.on('admin:notifications:read_all', () => {
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    });

    socket.on('admin:notification:deleted', ({ id }) => {
      setNotifications((prev) => {
        const target = prev.find((n) => n.id === id);
        if (target && !target.is_read) {
          setUnreadCount((c) => Math.max(0, c - 1));
        }
        return prev.filter((n) => n.id !== id);
      });
    });

    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      socket.disconnect();
    };
  }, []);

  const handleEnableSoundAndDesktop = async () => {
    const ok = await unlockAudioPlayback();
    if (ok) {
      setAudioBlocked(false);
      await playNotificationSound('new_order');
    }
    await requestDesktopPermission();
  };

  const handleMarkOneRead = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      await adminApi.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch { /* ignore */ }
  };

  const handleMarkAllRead = async () => {
    try {
      await adminApi.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
      setToastNotif(null);
    } catch { /* ignore */ }
  };

  const handleDeleteNotif = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      const target = notifications.find((n) => n.id === id);
      await adminApi.deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      if (target && !target.is_read) {
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    } catch { /* ignore */ }
  };

  const handleOpenOrder = (notif) => {
    if (!notif.is_read && notif.id) {
      handleMarkOneRead(notif.id);
    }
    setNotifOpen(false);
    setShowAllModal(false);
    setToastNotif(null);
    if (notif.order_id) {
      navigate(`/admin/orders?orderId=${notif.order_id}`);
    } else {
      navigate('/admin/orders');
    }
  };

  const isOnSettings = location.pathname.startsWith('/admin/settings');
  const currentSettingsTab = new URLSearchParams(location.search).get('tab') || 'hero';
  const showSettingsMenu = settingsHovered || isOnSettings;

  const handleLogout = () => {
    adminLogout();
    navigate('/admin/login');
  };

  return (
    <div className="admin-root">
      <div className="admin-layout">
        {/* Mobile overlay */}
        {sidebarOpen && (
          <div
            style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 99, backdropFilter: 'blur(4px)' }}
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
          <div className="admin-sidebar-header">
            <div className="admin-sidebar-brand">LUGHMANI PERFUME</div>
            <div className="admin-sidebar-subtitle">Admin Atelier</div>
          </div>

          <nav className="admin-sidebar-nav">
            {navItems.map(section => (
              <div key={section.section} className="admin-nav-section">
                <div className="admin-nav-section-label">{section.section}</div>
                {section.items.map(item =>
                  item.path === '/admin/settings' ? (
                    <div
                      key={item.path}
                      className="admin-settings-hover-group"
                      onMouseEnter={() => setSettingsHovered(true)}
                      onMouseLeave={() => setSettingsHovered(false)}
                    >
                      <NavLink
                        to="/admin/settings?tab=hero"
                        className={() => `admin-nav-item ${isOnSettings ? 'active' : ''}`}
                        onClick={() => setSettingsHovered(true)}
                      >
                        <span className="nav-icon">{item.icon}</span>
                        <span style={{ flex: 1 }}>{item.label}</span>
                        <span className={`admin-submenu-caret ${showSettingsMenu ? 'open' : ''}`}>▾</span>
                      </NavLink>

                      <div className={`admin-submenu ${showSettingsMenu ? 'open' : ''}`}>
                        {SETTINGS_SUBITEMS.map(sub => (
                          <Link
                            key={sub.tab}
                            to={`/admin/settings?tab=${sub.tab}`}
                            className={`admin-submenu-item ${isOnSettings && currentSettingsTab === sub.tab ? 'active' : ''}`}
                            onClick={() => setSidebarOpen(false)}
                          >
                            <span className="admin-submenu-dot" />
                            {sub.label}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.exact}
                      className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
                      onClick={() => setSidebarOpen(false)}
                    >
                      <span className="nav-icon">{item.icon}</span>
                      {item.label}
                    </NavLink>
                  )
                )}
              </div>
            ))}
          </nav>

          <div className="admin-sidebar-footer">
            <div className="admin-user-info">
              <div className="admin-avatar">
                {admin?.name?.charAt(0)?.toUpperCase() || 'A'}
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="admin-user-name">{admin?.name || 'Admin'}</div>
                <div className="admin-user-role">{admin?.role || 'Administrator'}</div>
              </div>
              <button
                className="admin-btn-icon"
                onClick={handleLogout}
                title="Logout"
                style={{ marginLeft: 'auto', flexShrink: 0 }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
              </button>
            </div>
          </div>
        </aside>

        {/* Main content */}
        <main className="admin-main">
          {/* Topbar */}
          <header className="admin-topbar">
            <button
              className="admin-btn-icon"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              style={{ display: 'none' }}
              id="sidebar-toggle"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
            </button>
            <h1 className="admin-topbar-title">{title}</h1>

            <div className="admin-topbar-actions">
              {/* Autoplay Blocked Recovery Button */}
              {audioBlocked && (
                <button
                  type="button"
                  className="admin-btn admin-btn-primary admin-btn-sm"
                  onClick={handleEnableSoundAndDesktop}
                  title="Browser blocked sound autoplay — click to enable notification ringtones"
                >
                  🔔 Enable Notifications
                </button>
              )}

              {/* Real-Time Notification Center Bell */}
              <div className="admin-notif-wrapper">
                <button
                  type="button"
                  className={`admin-btn admin-btn-ghost admin-btn-sm admin-notif-bell ${unreadCount > 0 ? 'has-unread' : ''}`}
                  onClick={() => setNotifOpen((prev) => !prev)}
                  title={socketConnected ? 'Real-Time Notification Center (Live)' : 'Notification Center (Reconnecting...)'}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: socketConnected ? '#10B981' : '#F59E0B',
                      display: 'inline-block',
                      marginLeft: 2
                    }}
                  />
                  {unreadCount > 0 && (
                    <span className="admin-notif-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
                  )}
                </button>

                {notifOpen && (
                  <div className="admin-notif-dropdown" style={{ width: '380px', maxWidth: '92vw' }}>
                    <div className="admin-notif-header">
                      <div>
                        <strong>Notification Center</strong>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginLeft: 8 }}>
                          {unreadCount} unread
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        {unreadCount > 0 && (
                          <button type="button" onClick={handleMarkAllRead}>
                            Mark All Read
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Mobile Lock-Screen Push Notification Controls */}
                    {isPushSupported() && (
                      <div
                        style={{
                          padding: '10px 14px',
                          borderBottom: '1px solid var(--admin-border)',
                          background: 'rgba(184, 146, 106, 0.08)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                            {pushSubscribed ? '📲 Phone Lock-Screen Alerts: ON' : '📲 Get Order Alerts on Phone Screen'}
                          </span>
                          {!pushSubscribed ? (
                            <button
                              type="button"
                              disabled={pushBusy}
                              onClick={handleEnableMobilePush}
                              className="admin-btn admin-btn-primary admin-btn-sm"
                              style={{ padding: '5px 10px', fontSize: '0.72rem', minHeight: '30px' }}
                            >
                              {pushBusy ? 'Enabling...' : 'Enable Now'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={pushBusy}
                              onClick={handleTestMobilePush}
                              className="admin-btn admin-btn-ghost admin-btn-sm"
                              style={{ padding: '4px 10px', fontSize: '0.72rem', minHeight: '28px' }}
                            >
                              {pushBusy ? 'Sending...' : '🔔 Test Alert'}
                            </button>
                          )}
                        </div>
                        {pushStatusMsg && (
                          <div style={{ fontSize: '0.72rem', color: pushStatusMsg.startsWith('✓') ? '#10B981' : '#EF4444' }}>
                            {pushStatusMsg}
                          </div>
                        )}
                      </div>
                    )}

                    {notifications.length === 0 ? (
                      <div className="admin-notif-empty">
                        No notifications yet. New customer orders will appear here instantly.
                      </div>
                    ) : (
                      <div className="admin-notif-list" style={{ maxHeight: '360px', overflowY: 'auto' }}>
                        {notifications.slice(0, 8).map((n) => (
                          <div
                            key={n.id}
                            className="admin-notif-item"
                            onClick={() => handleOpenOrder(n)}
                            style={{
                              cursor: 'pointer',
                              background: n.is_read ? 'transparent' : 'rgba(184, 146, 106, 0.10)',
                              borderLeft: n.is_read ? '3px solid transparent' : '3px solid var(--gold)'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                              <div className="admin-notif-item-title">
                                {getNotifIcon(n.type)} {n.title || 'New Order Received'}
                              </div>
                              <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                                {!n.is_read && (
                                  <button
                                    type="button"
                                    title="Mark as Read"
                                    onClick={(e) => handleMarkOneRead(n.id, e)}
                                    style={{ border: 'none', background: 'transparent', color: 'var(--gold)', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 600 }}
                                  >
                                    ✓ Read
                                  </button>
                                )}
                                <button
                                  type="button"
                                  title="Delete Notification"
                                  onClick={(e) => handleDeleteNotif(n.id, e)}
                                  style={{ border: 'none', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.78rem' }}
                                >
                                  ✕
                                </button>
                              </div>
                            </div>

                            <div className="admin-notif-item-meta" style={{ marginTop: 3 }}>
                              <strong>{n.customer_name || 'Guest'}</strong> &bull;{' '}
                              <span style={{ color: 'var(--gold)', fontWeight: 600 }}>{n.order_number || `#${n.order_id}`}</span> &bull;{' '}
                              <strong>PKR {Number(n.order_total || 0).toLocaleString()}</strong>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                              <span>{new Date(n.created_at).toLocaleString()}</span>
                              <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>{formatStatus(n.order_status)}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="admin-notif-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <button
                        type="button"
                        style={{ border: 'none', background: 'transparent', color: 'var(--gold)', fontWeight: 600, cursor: 'pointer', fontSize: '0.8rem' }}
                        onClick={() => { setNotifOpen(false); setShowAllModal(true); }}
                      >
                        View All Notifications ({notifications.length})
                      </button>
                      <Link
                        to="/admin/settings?tab=store"
                        onClick={() => setNotifOpen(false)}
                        style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}
                      >
                        ⚙ Sound Settings
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                className="admin-btn admin-btn-ghost admin-btn-sm"
                onClick={toggleTheme}
                title={isDark ? 'Switch to Day Mode' : 'Switch to Night Mode'}
              >
                {isDark ? '☀️ Day' : '🌙 Night'}
              </button>
              <a href="/" target="_blank" className="admin-btn admin-btn-ghost admin-btn-sm">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                View Store
              </a>
            </div>
          </header>

          {/* Instant Floating Real-Time Popup Notification */}
          {toastNotif && (
            <div className="admin-order-toast" role="alert">
              <div className="admin-order-toast-body">
                <div className="admin-order-toast-title">
                  {getNotifIcon(toastNotif.type)} {toastNotif.title || 'New Order Received'} — {toastNotif.order_number || `#${toastNotif.order_id}`}
                </div>
                <div className="admin-order-toast-meta">
                  Customer: <strong>{toastNotif.customer_name || 'Guest'}</strong> &bull;{' '}
                  Items: <strong>{toastNotif.item_count || 1}</strong> &bull;{' '}
                  Total: <strong>PKR {Number(toastNotif.order_total || 0).toLocaleString()}</strong>
                </div>
              </div>
              <div className="admin-order-toast-actions">
                <button
                  type="button"
                  className="admin-btn admin-btn-primary admin-btn-sm"
                  onClick={() => handleOpenOrder(toastNotif)}
                >
                  View Order
                </button>
                <button type="button" className="admin-order-toast-close" onClick={() => setToastNotif(null)} aria-label="Dismiss">
                  ✕
                </button>
              </div>
            </div>
          )}

          {/* View All Notifications Modal */}
          {showAllModal && (
            <div className="admin-modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowAllModal(false)}>
              <div className="admin-modal admin-modal-lg" style={{ maxWidth: '720px' }}>
                <div className="admin-modal-header">
                  <span className="admin-modal-title">All Admin Notifications ({notifications.length})</span>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {unreadCount > 0 && (
                      <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" onClick={handleMarkAllRead}>
                        Mark All Read
                      </button>
                    )}
                    <button className="admin-modal-close" onClick={() => setShowAllModal(false)}>✕</button>
                  </div>
                </div>
                <div className="admin-modal-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
                  {notifications.length === 0 ? (
                    <div className="admin-empty">No notifications recorded yet.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          style={{
                            padding: '12px 14px',
                            borderRadius: 6,
                            border: '1px solid var(--border-subtle)',
                            background: n.is_read ? 'transparent' : 'rgba(184, 146, 106, 0.08)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 12,
                            flexWrap: 'wrap'
                          }}
                        >
                          <div style={{ flex: '1 1 280px' }}>
                            <div style={{ fontWeight: 600, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                              {getNotifIcon(n.type)} {n.title}{' '}
                              <span style={{ color: 'var(--gold)', marginLeft: 6 }}>{n.order_number || `#${n.order_id}`}</span>
                              {!n.is_read && (
                                <span style={{ marginLeft: 8, fontSize: '0.68rem', padding: '2px 7px', borderRadius: 999, background: 'var(--gold)', color: '#fff' }}>
                                  UNREAD
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 3 }}>
                              Customer: <strong>{n.customer_name || 'Guest'}</strong> &bull; Items: <strong>{n.item_count || 1}</strong> &bull; Total:{' '}
                              <strong>PKR {Number(n.order_total || 0).toLocaleString()}</strong> &bull; Status: <strong>{formatStatus(n.order_status)}</strong>
                            </div>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 3 }}>
                              {new Date(n.created_at).toLocaleString()}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {n.order_id && (
                              <button type="button" className="admin-btn admin-btn-primary admin-btn-sm" onClick={() => handleOpenOrder(n)}>
                                View Order
                              </button>
                            )}
                            {!n.is_read && (
                              <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" onClick={(e) => handleMarkOneRead(n.id, e)}>
                                Mark Read
                              </button>
                            )}
                            <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" style={{ color: '#B91C1C' }} onClick={(e) => handleDeleteNotif(n.id, e)}>
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="admin-page">
            {children}
          </div>
        </main>
      </div>

      <style>{`
        @media (max-width: 1024px) {
          #sidebar-toggle { display: flex !important; }
        }
      `}</style>
    </div>
  );
}
