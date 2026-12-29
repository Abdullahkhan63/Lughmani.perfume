const express = require('express');
const { getPool, sql } = require('../config/db');
const { adminAuthMiddleware } = require('../middleware/auth');
const { emitAdminNotificationSync } = require('../services/realtimeService');
const {
  getPublicVapidKey,
  savePushSubscription,
  removePushSubscription,
  sendPushToAllAdmins
} = require('../services/pushService');

const router = express.Router();
router.use(adminAuthMiddleware);

// GET /api/admin/notifications - Fetch persistent notifications + unread count
router.get('/', async (req, res) => {
  try {
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '50', 10)));
    const pool = await getPool();

    const listRes = await pool.request()
      .input('limit', sql.Int, limit)
      .query(`
        SELECT * FROM AdminNotifications
        ORDER BY created_at DESC
        OFFSET 0 ROWS FETCH NEXT @limit ROWS ONLY
      `);

    const unreadRes = await pool.request()
      .query(`SELECT COUNT(*) as unread_count FROM AdminNotifications WHERE is_read = false`);

    res.json({
      notifications: listRes.recordset,
      unreadCount: parseInt(unreadRes.recordset[0]?.unread_count || 0, 10)
    });
  } catch (err) {
    console.error('Admin notifications fetch error:', err);
    res.status(500).json({ error: 'Failed to load notifications.' });
  }
});

// PATCH /api/admin/notifications/read-all - Mark all notifications as read
router.patch('/read-all', async (req, res) => {
  try {
    const pool = await getPool();
    await pool.request().query(`UPDATE AdminNotifications SET is_read = true WHERE is_read = false`);
    emitAdminNotificationSync('admin:notifications:read_all', { at: new Date().toISOString() });
    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    console.error('Mark all notifications read error:', err);
    res.status(500).json({ error: 'Failed to mark notifications as read.' });
  }
});

// PATCH /api/admin/notifications/:id/read - Mark single notification as read
router.patch('/:id/read', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid notification ID.' });

    const pool = await getPool();
    await pool.request()
      .input('id', sql.Int, id)
      .query(`UPDATE AdminNotifications SET is_read = true WHERE id = @id`);

    emitAdminNotificationSync('admin:notification:read', { id });
    res.json({ message: 'Notification marked as read.', id });
  } catch (err) {
    console.error('Mark notification read error:', err);
    res.status(500).json({ error: 'Failed to update notification.' });
  }
});

// GET /api/admin/notifications/push-public-key - Return VAPID public key for browser PushManager
router.get('/push-public-key', async (req, res) => {
  try {
    const publicKey = await getPublicVapidKey();
    res.json({ publicKey });
  } catch (err) {
    console.error('VAPID public key error:', err);
    res.status(500).json({ error: 'Failed to initialize push notifications.' });
  }
});

// POST /api/admin/notifications/push-subscribe - Save mobile/desktop Web Push subscription
router.post('/push-subscribe', async (req, res) => {
  try {
    const { subscription } = req.body || {};
    if (!subscription || !subscription.endpoint) {
      return res.status(400).json({ error: 'Valid push subscription is required.' });
    }
    await savePushSubscription({
      adminId: req.admin?.id || null,
      subscription,
      userAgent: req.headers['user-agent'] || ''
    });
    res.json({ message: 'Mobile push notifications enabled for this device!' });
  } catch (err) {
    console.error('Push subscribe error:', err);
    res.status(500).json({ error: 'Failed to save push subscription.' });
  }
});

// POST /api/admin/notifications/push-unsubscribe - Remove device push subscription
router.post('/push-unsubscribe', async (req, res) => {
  try {
    const { endpoint } = req.body || {};
    if (endpoint) await removePushSubscription(endpoint);
    res.json({ message: 'Mobile push notifications disabled for this device.' });
  } catch (err) {
    console.error('Push unsubscribe error:', err);
    res.status(500).json({ error: 'Failed to unsubscribe device.' });
  }
});

// POST /api/admin/notifications/push-test - Send a live test notification to subscribed phone(s)
router.post('/push-test', async (req, res) => {
  try {
    const result = await sendPushToAllAdmins({
      title: 'New Perfume Order',
      body: 'LP-TEST-0001 · Sample Customer ordered Monarch (PKR 2,149)',
      url: '/admin/orders',
      tag: `lp-test-${Date.now()}`
    });
    if (result.total === 0) {
      return res.status(400).json({ error: 'No subscribed devices yet. Tap "Enable Phone Alerts" first.' });
    }
    res.json({ message: `Test notification sent to ${result.sent} device(s)!`, ...result });
  } catch (err) {
    console.error('Push test error:', err);
    res.status(500).json({ error: 'Failed to send test push notification.' });
  }
});

// DELETE /api/admin/notifications/:id - Delete a notification
router.delete('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid notification ID.' });

    const pool = await getPool();
    await pool.request()
      .input('id', sql.Int, id)
      .query(`DELETE FROM AdminNotifications WHERE id = @id`);

    emitAdminNotificationSync('admin:notification:deleted', { id });
    res.json({ message: 'Notification deleted.', id });
  } catch (err) {
    console.error('Delete notification error:', err);
    res.status(500).json({ error: 'Failed to delete notification.' });
  }
});

module.exports = router;

