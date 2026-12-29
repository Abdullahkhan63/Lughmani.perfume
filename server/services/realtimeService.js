const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { getPool, sql } = require('../config/db');
const { sendPushToAllAdmins } = require('./pushService');

const ADMIN_JWT_SECRET = process.env.ADMIN_JWT_SECRET || 'lughmani-admin-secret-key-2024-secure';

let io = null;

/**
 * Initialize Socket.IO with strict Admin JWT authentication.
 * Only authenticated & authorized admin users can join the private "admins" room.
 */
function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (
          origin === process.env.FRONTEND_URL ||
          origin.endsWith('.vercel.app') ||
          origin.startsWith('http://localhost:')
        ) {
          return cb(null, true);
        }
        return cb(null, true);
      },
      credentials: true
    },
    transports: ['websocket', 'polling']
  });

  // Authenticate every Socket.IO connection with Admin JWT
  io.use((socket, next) => {
    try {
      const rawToken =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');

      if (!rawToken) {
        return next(new Error('Admin authentication required.'));
      }

      const decoded = jwt.verify(rawToken, ADMIN_JWT_SECRET);
      if (!decoded || !decoded.isAdmin) {
        return next(new Error('Forbidden: Admin privileges required.'));
      }

      socket.admin = decoded;
      return next();
    } catch {
      return next(new Error('Invalid or expired admin token.'));
    }
  });

  io.on('connection', (socket) => {
    socket.join('admins');
    console.log(`🔔 Admin connected to real-time notifications: ${socket.admin?.email || socket.admin?.id} (${socket.id})`);

    socket.on('disconnect', () => {
      // Clean disconnect
    });
  });

  console.log('⚡ Socket.IO Real-Time Admin Notification Server initialized');
  return io;
}

function getIO() {
  return io;
}

/**
 * Persist a notification in AdminNotifications (idempotent via event_key)
 * and immediately broadcast it via Socket.IO to all connected admins.
 */
async function createAndEmitAdminNotification({
  eventKey,
  type = 'new_order',
  title,
  message = '',
  orderId = null,
  orderNumber = null,
  customerName = null,
  itemCount = 1,
  orderTotal = 0,
  orderStatus = 'order_placed'
}) {
  try {
    const pool = await getPool();

    // Idempotency guard: prevent duplicate notifications for the same order event
    if (eventKey) {
      const existing = await pool.request()
        .input('eventKey', sql.NVarChar, eventKey)
        .query('SELECT * FROM AdminNotifications WHERE event_key = @eventKey');

      if (existing.recordset.length > 0) {
        return { duplicate: true, notification: existing.recordset[0] };
      }
    }

    const inserted = await pool.request()
      .input('eventKey', sql.NVarChar, eventKey || null)
      .input('type', sql.NVarChar, type)
      .input('title', sql.NVarChar, title)
      .input('message', sql.NVarChar, message)
      .input('orderId', sql.Int, orderId ? parseInt(orderId, 10) : null)
      .input('orderNumber', sql.NVarChar, orderNumber || null)
      .input('customerName', sql.NVarChar, customerName || null)
      .input('itemCount', sql.Int, parseInt(itemCount, 10) || 1)
      .input('orderTotal', sql.Decimal(10, 2), parseFloat(orderTotal) || 0)
      .input('orderStatus', sql.NVarChar, orderStatus || 'order_placed')
      .query(`
        INSERT INTO AdminNotifications (
          event_key, type, title, message, order_id, order_number,
          customer_name, item_count, order_total, order_status, is_read
        )
        OUTPUT INSERTED.*
        VALUES (
          @eventKey, @type, @title, @message, @orderId, @orderNumber,
          @customerName, @itemCount, @orderTotal, @orderStatus, false
        )
      `);

    const notification = inserted.recordset[0];

    // Broadcast instantly to all authenticated admin clients (desktop & mobile open tabs)
    if (io) {
      io.to('admins').emit('admin:notification', notification);
    }

    // Also deliver native Web Push notification to subscribed Admin phones (works even on lock screen!)
    sendPushToAllAdmins({
      title: title || 'New Perfume Order',
      body: message || `${orderNumber || `#${orderId}`} · ${customerName || 'Customer'} placed a new order (PKR ${parseFloat(orderTotal || 0).toLocaleString()})`,
      url: orderId ? `/admin/orders?orderId=${orderId}` : '/admin/orders',
      tag: eventKey || `lp-order-${orderId || Date.now()}`,
      orderId
    }).catch((err) => console.error('⚠️ Admin Web Push warning:', err.message));

    return { duplicate: false, notification };
  } catch (err) {
    // Handle race condition on UNIQUE(event_key) gracefully
    if (String(err.message || '').toLowerCase().includes('unique')) {
      return { duplicate: true };
    }
    console.error('⚠️ Failed to create/emit admin notification:', err.message);
    return { error: err.message };
  }
}

function emitAdminNotificationSync(eventName, payload) {
  if (io) {
    io.to('admins').emit(eventName, payload);
  }
}

module.exports = {
  initSocket,
  getIO,
  createAndEmitAdminNotification,
  emitAdminNotificationSync
};
