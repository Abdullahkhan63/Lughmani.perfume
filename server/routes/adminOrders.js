const express = require('express');
const { getPool, sql } = require('../config/db');
const { adminAuthMiddleware } = require('../middleware/auth');
const { sendOrderStatusNotification } = require('../services/notificationService');
const { generateInvoicePdfBuffer } = require('../services/invoiceService');
const { createAndEmitAdminNotification } = require('../services/realtimeService');
const {
  ALLOWED_STATUS_KEYS,
  ALLOWED_PAYMENT_STATUSES,
  normalizeStatus,
  getStatusLabel
} = require('../utils/orderStatuses');

const router = express.Router();
router.use(adminAuthMiddleware);

async function fetchOrderItems(pool, orderId) {
  const items = await pool.request()
    .input('orderId', sql.Int, orderId)
    .query(`
      SELECT oi.*, p.name as product_name, p.image_url,
             COALESCE(oi.variant_name, pv.variant_name, 'Standard') as variant_name
      FROM OrderItems oi
      LEFT JOIN Products p ON oi.product_id = p.id
      LEFT JOIN ProductVariants pv ON oi.variant_id = pv.id
      WHERE oi.order_id = @orderId
    `);
  return items.recordset;
}

async function fetchOrderHistory(pool, orderId) {
  const hist = await pool.request()
    .input('orderId', sql.Int, orderId)
    .query(`
      SELECT id, status, note, courier_name, tracking_number, updated_by, created_at
      FROM OrderStatusHistory
      WHERE order_id = @orderId
      ORDER BY created_at DESC, id DESC
    `);
  return hist.recordset.map(h => ({
    ...h,
    status: normalizeStatus(h.status),
    statusLabel: getStatusLabel(h.status)
  }));
}

// GET /api/admin/orders - list all orders with pagination, search (ID/name/email/phone), status & date filters
router.get('/', async (req, res) => {
  try {
    const pool = await getPool();
    const { page = 1, limit = 20, status = '', search = '', dateFrom = '', dateTo = '' } = req.query;
    const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const parsedPage = Math.max(1, parseInt(page, 10) || 1);
    const offset = (parsedPage - 1) * parsedLimit;

    let where = 'WHERE 1=1';
    const request = pool.request();
    const countReq = pool.request();

    if (status) {
      const canonical = normalizeStatus(status);
      // Match both canonical and legacy aliases
      if (canonical === 'order_placed') {
        where += ` AND o.status IN ('order_placed', 'pending')`;
      } else if (canonical === 'order_confirmed') {
        where += ` AND o.status IN ('order_confirmed', 'confirmed')`;
      } else if (canonical === 'dispatched') {
        where += ` AND o.status IN ('dispatched', 'shipped')`;
      } else {
        where += ' AND o.status = @status';
        request.input('status', sql.NVarChar, canonical);
        countReq.input('status', sql.NVarChar, canonical);
      }
    }

    if (search && search.trim()) {
      const q = search.trim();
      const searchNumericId = /^\d+$/.test(q) ? parseInt(q, 10) : -1;
      where += ` AND (
        LOWER(COALESCE(o.order_number, '')) LIKE LOWER(@search)
        OR LOWER(COALESCE(o.shipping_name, '')) LIKE LOWER(@search)
        OR LOWER(COALESCE(o.shipping_phone, '')) LIKE LOWER(@search)
        OR LOWER(COALESCE(o.customer_email, u.email, '')) LIKE LOWER(@search)
        OR LOWER(COALESCE(o.tracking_number, '')) LIKE LOWER(@search)
        OR o.id = @searchId
      )`;
      request.input('search', sql.NVarChar, `%${q}%`);
      request.input('searchId', sql.Int, searchNumericId);
      countReq.input('search', sql.NVarChar, `%${q}%`);
      countReq.input('searchId', sql.Int, searchNumericId);
    }

    if (dateFrom) {
      where += ' AND o.created_at >= @dateFrom';
      request.input('dateFrom', sql.NVarChar, `${dateFrom}T00:00:00Z`);
      countReq.input('dateFrom', sql.NVarChar, `${dateFrom}T00:00:00Z`);
    }

    if (dateTo) {
      where += ' AND o.created_at <= @dateTo';
      request.input('dateTo', sql.NVarChar, `${dateTo}T23:59:59Z`);
      countReq.input('dateTo', sql.NVarChar, `${dateTo}T23:59:59Z`);
    }

    request.input('offset', sql.Int, offset);
    request.input('limit', sql.Int, parsedLimit);

    const result = await request.query(`
      SELECT o.*,
             COALESCE(o.shipping_name, u.name) as customer_name,
             COALESCE(o.customer_email, u.email) as customer_email
      FROM Orders o
      LEFT JOIN Users u ON o.user_id = u.id
      ${where}
      ORDER BY o.created_at DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `);

    for (const order of result.recordset) {
      order.status = normalizeStatus(order.status);
      order.statusLabel = getStatusLabel(order.status);
      order.invoice_number = order.invoice_number || `INV-${(order.order_number || String(order.id)).replace(/^LP-/, '')}`;
      order.items = await fetchOrderItems(pool, order.id);
    }

    const countResult = await countReq.query(`
      SELECT COUNT(*) as total
      FROM Orders o
      LEFT JOIN Users u ON o.user_id = u.id
      ${where}
    `);

    const total = parseInt(countResult.recordset[0].total, 10) || 0;

    res.json({
      orders: result.recordset,
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.max(1, Math.ceil(total / parsedLimit))
    });
  } catch (err) {
    console.error('Admin orders error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/admin/orders/:id - single order detail with items, status history, & notification logs
router.get('/:id', async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (isNaN(orderId)) return res.status(400).json({ error: 'Invalid order ID.' });

    const pool = await getPool();
    const result = await pool.request()
      .input('id', sql.Int, orderId)
      .query(`
        SELECT o.*,
               COALESCE(o.shipping_name, u.name) as customer_name,
               COALESCE(o.customer_email, u.email) as customer_email,
               COALESCE(o.shipping_phone, u.phone) as customer_phone
        FROM Orders o
        LEFT JOIN Users u ON o.user_id = u.id
        WHERE o.id = @id
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const order = result.recordset[0];
    order.status = normalizeStatus(order.status);
    order.statusLabel = getStatusLabel(order.status);
    order.invoice_number = order.invoice_number || `INV-${(order.order_number || String(order.id)).replace(/^LP-/, '')}`;
    order.items = await fetchOrderItems(pool, order.id);
    order.history = await fetchOrderHistory(pool, order.id);

    const notifRes = await pool.request()
      .input('orderId', sql.Int, order.id)
      .query(`SELECT event_key, recipient_email, status, error_message, created_at FROM OrderNotificationLogs WHERE order_id = @orderId ORDER BY created_at DESC`);
    order.notifications = notifRes.recordset;

    res.json(order);
  } catch (err) {
    console.error('Admin order detail error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/admin/orders/:id/invoice - Download or print PDF invoice
router.get('/:id/invoice', async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (isNaN(orderId)) return res.status(400).json({ error: 'Invalid order ID.' });

    const pool = await getPool();
    const result = await pool.request()
      .input('id', sql.Int, orderId)
      .query(`
        SELECT o.*,
               COALESCE(o.shipping_name, u.name) as customer_name,
               COALESCE(o.customer_email, u.email) as customer_email,
               COALESCE(o.shipping_phone, u.phone) as customer_phone
        FROM Orders o
        LEFT JOIN Users u ON o.user_id = u.id
        WHERE o.id = @id
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const order = result.recordset[0];
    order.items = await fetchOrderItems(pool, order.id);
    const invoiceNumber = order.invoice_number || `INV-${(order.order_number || String(order.id)).replace(/^LP-/, '')}`;
    order.invoice_number = invoiceNumber;

    const pdfBuffer = await generateInvoicePdfBuffer(order);
    const disposition = req.query.inline === '1' ? 'inline' : 'attachment';

    res.status(200);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Content-Disposition', `${disposition}; filename="${invoiceNumber}.pdf"`);
    res.setHeader('Cache-Control', 'no-store');
    res.end(pdfBuffer);
  } catch (err) {
    console.error('Admin invoice PDF error:', err);
    res.status(500).json({ error: 'Failed to generate invoice PDF.' });
  }
});

// PATCH /api/admin/orders/:id/status - Update status, payment_status, courier, tracking #, ETA, & history
router.patch('/:id/status', async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (isNaN(orderId)) return res.status(400).json({ error: 'Invalid order ID.' });

    const {
      status,
      payment_status,
      courier_name,
      tracking_number,
      estimated_delivery_date,
      note
    } = req.body;

    const normalizedStatus = status ? normalizeStatus(status) : null;

    if (status && !ALLOWED_STATUS_KEYS.includes(normalizedStatus)) {
      return res.status(400).json({ error: `Invalid status. Allowed: ${ALLOWED_STATUS_KEYS.join(', ')}` });
    }
    if (payment_status && !ALLOWED_PAYMENT_STATUSES.includes(payment_status)) {
      return res.status(400).json({ error: `Invalid payment status. Allowed: ${ALLOWED_PAYMENT_STATUSES.join(', ')}` });
    }

    const pool = await getPool();
    const existingRes = await pool.request()
      .input('id', sql.Int, orderId)
      .query(`
        SELECT o.*,
               COALESCE(o.shipping_name, u.name) as customer_name,
               COALESCE(o.customer_email, u.email) as customer_email,
               COALESCE(o.shipping_phone, u.phone) as customer_phone
        FROM Orders o
        LEFT JOIN Users u ON o.user_id = u.id
        WHERE o.id = @id
      `);

    if (existingRes.recordset.length === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const existing = existingRes.recordset[0];
    const previousStatus = normalizeStatus(existing.status);
    const previousPaymentStatus = existing.payment_status || 'pending';

    const request = pool.request().input('id', sql.Int, orderId);
    const updates = [];

    if (normalizedStatus) {
      request.input('status', sql.NVarChar, normalizedStatus);
      updates.push('status = @status');
      updates.push('status_updated_at = GETDATE()');
    }
    if (payment_status) {
      request.input('payment_status', sql.NVarChar, payment_status);
      updates.push('payment_status = @payment_status');
    }
    if (courier_name !== undefined) {
      request.input('courier_name', sql.NVarChar, courier_name || null);
      updates.push('courier_name = @courier_name');
    }
    if (tracking_number !== undefined) {
      request.input('tracking_number', sql.NVarChar, tracking_number || null);
      updates.push('tracking_number = @tracking_number');
    }
    if (estimated_delivery_date !== undefined) {
      request.input('estimated_delivery_date', sql.NVarChar, estimated_delivery_date || null);
      updates.push('estimated_delivery_date = @estimated_delivery_date');
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No updates provided.' });
    }

    await request.query(`UPDATE Orders SET ${updates.join(', ')} WHERE id = @id`);

    // Restore stock safely if transitioning into cancelled/returned for the first time
    if (
      normalizedStatus &&
      ['cancelled', 'returned'].includes(normalizedStatus) &&
      !['cancelled', 'returned', 'refunded'].includes(previousStatus)
    ) {
      const orderItems = await fetchOrderItems(pool, orderId);
      for (const item of orderItems) {
        if (item.variant_id) {
          await pool.request()
            .input('variantId', sql.Int, item.variant_id)
            .input('qty', sql.Int, item.quantity)
            .query('UPDATE ProductVariants SET stock = stock + @qty WHERE id = @variantId');
        }
        if (item.product_id) {
          await pool.request()
            .input('productId', sql.Int, item.product_id)
            .input('qty', sql.Int, item.quantity)
            .query('UPDATE Products SET stock = stock + @qty WHERE id = @productId');
        }
      }
    }

    const finalStatus = normalizedStatus || previousStatus;
    const finalCourier = courier_name !== undefined ? courier_name : existing.courier_name;
    const finalTracking = tracking_number !== undefined ? tracking_number : existing.tracking_number;
    const finalEta = estimated_delivery_date !== undefined ? estimated_delivery_date : existing.estimated_delivery_date;
    const adminActor = req.admin?.name || req.admin?.email || 'Admin';

    // Record status history when status changed or tracking/note was added
    const statusChanged = Boolean(normalizedStatus && normalizedStatus !== previousStatus);
    const shipmentUpdated =
      (courier_name !== undefined && courier_name !== existing.courier_name) ||
      (tracking_number !== undefined && tracking_number !== existing.tracking_number);

    if (statusChanged || shipmentUpdated || (note && note.trim())) {
      await pool.request()
        .input('orderId', sql.Int, orderId)
        .input('status', sql.NVarChar, finalStatus)
        .input('note', sql.NVarChar, (note && note.trim()) || `Status updated to ${getStatusLabel(finalStatus)}.`)
        .input('courier', sql.NVarChar, finalCourier || null)
        .input('tracking', sql.NVarChar, finalTracking || null)
        .input('updatedBy', sql.NVarChar, adminActor)
        .query(`
          INSERT INTO OrderStatusHistory (order_id, status, note, courier_name, tracking_number, updated_by)
          VALUES (@orderId, @status, @note, @courier, @tracking, @updatedBy)
        `);
    }

    // Automatic customer email + SMS notifications (idempotent per order + event)
    const notificationResults = {};

    if (statusChanged) {
      notificationResults.statusEmail = await sendOrderStatusNotification({
        orderId,
        orderNumber: existing.order_number,
        status: finalStatus,
        customerName: existing.shipping_name || existing.customer_name || 'Valued Customer',
        customerEmail: existing.customer_email,
        customerPhone: existing.shipping_phone || existing.customer_phone,
        total: existing.total,
        courierName: finalCourier,
        trackingNumber: finalTracking,
        estimatedDeliveryDate: finalEta,
        note: note || null
      });
    }

    if (payment_status && payment_status !== previousPaymentStatus) {
      if (payment_status === 'paid') {
        notificationResults.paymentEmail = await sendOrderStatusNotification({
          orderId,
          orderNumber: existing.order_number,
          eventType: 'payment_paid',
          customerName: existing.shipping_name || existing.customer_name || 'Valued Customer',
          customerEmail: existing.customer_email,
          customerPhone: existing.shipping_phone || existing.customer_phone,
          total: existing.total
        });
      } else if (payment_status === 'refunded' && finalStatus !== 'refunded') {
        notificationResults.refundEmail = await sendOrderStatusNotification({
          orderId,
          orderNumber: existing.order_number,
          eventType: 'refunded',
          customerName: existing.shipping_name || existing.customer_name || 'Valued Customer',
          customerEmail: existing.customer_email,
          customerPhone: existing.shipping_phone || existing.customer_phone,
          total: existing.total
        });
      }
    }

    // Real-time Admin Alerts for Cancellation, Payment Received, & Returns/Refunds
    const orderItemsCount = (await fetchOrderItems(pool, orderId)).reduce((s, it) => s + (parseInt(it.quantity, 10) || 1), 0);

    if (statusChanged && finalStatus === 'cancelled') {
      createAndEmitAdminNotification({
        eventKey: `order_cancelled_${orderId}`,
        type: 'order_cancelled',
        title: 'Order Cancelled',
        message: `Order ${existing.order_number || `#${orderId}`} (${existing.shipping_name || existing.customer_name}) was cancelled.`,
        orderId,
        orderNumber: existing.order_number,
        customerName: existing.shipping_name || existing.customer_name,
        itemCount: orderItemsCount,
        orderTotal: existing.total,
        orderStatus: 'cancelled'
      }).catch(() => {});
    } else if (statusChanged && ['returned', 'refunded'].includes(finalStatus)) {
      createAndEmitAdminNotification({
        eventKey: `order_${finalStatus}_${orderId}`,
        type: 'admin_alert',
        title: finalStatus === 'refunded' ? 'Refund Processed' : 'Order Returned',
        message: `Order ${existing.order_number || `#${orderId}`} marked as ${getStatusLabel(finalStatus)}.`,
        orderId,
        orderNumber: existing.order_number,
        customerName: existing.shipping_name || existing.customer_name,
        itemCount: orderItemsCount,
        orderTotal: existing.total,
        orderStatus: finalStatus
      }).catch(() => {});
    }

    if (payment_status && payment_status !== previousPaymentStatus && payment_status === 'paid') {
      createAndEmitAdminNotification({
        eventKey: `payment_received_${orderId}`,
        type: 'payment_received',
        title: 'Payment Received',
        message: `PKR ${parseFloat(existing.total || 0).toLocaleString()} received for order ${existing.order_number || `#${orderId}`}.`,
        orderId,
        orderNumber: existing.order_number,
        customerName: existing.shipping_name || existing.customer_name,
        itemCount: orderItemsCount,
        orderTotal: existing.total,
        orderStatus: finalStatus
      }).catch(() => {});
    }

    const updatedHistory = await fetchOrderHistory(pool, orderId);

    res.json({
      message: 'Order updated successfully.',
      status: finalStatus,
      statusLabel: getStatusLabel(finalStatus),
      payment_status: payment_status || previousPaymentStatus,
      courier_name: finalCourier || null,
      tracking_number: finalTracking || null,
      estimated_delivery_date: finalEta || null,
      history: updatedHistory,
      notifications: notificationResults
    });
  } catch (err) {
    console.error('Admin update order error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// DELETE /api/admin/orders/delivered/clear - Clear all delivered orders
router.delete('/delivered/clear', async (req, res) => {
  try {
    const pool = await getPool();
    const countRes = await pool.request()
      .query("SELECT COUNT(*) as total FROM Orders WHERE status = 'delivered'");
    const count = parseInt(countRes.recordset[0]?.total || 0, 10);

    await pool.request().query("DELETE FROM Orders WHERE status = 'delivered'");

    res.json({ message: `Cleared ${count} delivered order(s).`, clearedCount: count });
  } catch (err) {
    console.error('Clear delivered orders error:', err);
    res.status(500).json({ error: 'Failed to clear delivered orders.' });
  }
});

// DELETE /api/admin/orders/:id - Clear a single delivered order
router.delete('/:id', async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (isNaN(orderId)) return res.status(400).json({ error: 'Invalid order ID.' });

    const pool = await getPool();
    const existing = await pool.request()
      .input('id', sql.Int, orderId)
      .query('SELECT id, status, order_number FROM Orders WHERE id = @id');

    if (existing.recordset.length === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const ord = existing.recordset[0];
    if (normalizeStatus(ord.status) !== 'delivered') {
      return res.status(400).json({ error: 'Only delivered orders can be cleared.' });
    }

    await pool.request().input('id', sql.Int, orderId).query('DELETE FROM Orders WHERE id = @id');
    res.json({ message: `Order ${ord.order_number || `#${orderId}`} cleared successfully.` });
  } catch (err) {
    console.error('Delete delivered order error:', err);
    res.status(500).json({ error: 'Failed to clear order.' });
  }
});

module.exports = router;
