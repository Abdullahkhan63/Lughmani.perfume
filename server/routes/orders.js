const express = require('express');
const { getPool, sql } = require('../config/db');
const { authMiddleware, optionalAuthMiddleware } = require('../middleware/auth');
const { sendOrderConfirmationNotifications } = require('../services/notificationService');
const { getDeliverySettings, calculateDeliveryFee } = require('../services/settingsService');
const { generateInvoicePdfBuffer } = require('../services/invoiceService');
const { normalizeStatus, getStatusLabel, TRACKING_STEPS } = require('../utils/orderStatuses');
const { createAndEmitAdminNotification } = require('../services/realtimeService');

const router = express.Router();

async function hydrateOrder(pool, order) {
  const itemsRes = await pool.request()
    .input('orderId', sql.Int, order.id)
    .query(`
      SELECT oi.*, p.name as product_name, p.image_url,
             COALESCE(oi.variant_name, pv.variant_name, 'Standard') as variant_name
      FROM OrderItems oi
      LEFT JOIN Products p ON oi.product_id = p.id
      LEFT JOIN ProductVariants pv ON oi.variant_id = pv.id
      WHERE oi.order_id = @orderId
    `);

  const historyRes = await pool.request()
    .input('orderId', sql.Int, order.id)
    .query(`
      SELECT id, status, note, courier_name, tracking_number, updated_by, created_at
      FROM OrderStatusHistory
      WHERE order_id = @orderId
      ORDER BY created_at ASC, id ASC
    `);

  const canonicalStatus = normalizeStatus(order.status);
  const history = historyRes.recordset.map(h => ({
    ...h,
    status: normalizeStatus(h.status),
    statusLabel: getStatusLabel(h.status)
  }));

  // Backfill initial history entry for legacy orders created before OrderStatusHistory existed
  if (history.length === 0) {
    history.push({
      id: 0,
      status: canonicalStatus,
      statusLabel: getStatusLabel(canonicalStatus),
      note: 'Order placed.',
      courier_name: order.courier_name || null,
      tracking_number: order.tracking_number || null,
      updated_by: 'System',
      created_at: order.created_at
    });
  }

  return {
    ...order,
    status: canonicalStatus,
    statusLabel: getStatusLabel(canonicalStatus),
    invoice_number: order.invoice_number || `INV-${(order.order_number || String(order.id)).replace(/^LP-/, '')}`,
    items: itemsRes.recordset,
    history
  };
}

// POST /api/orders - Place perfume order (supports both Guests and Authenticated Users)
router.post('/', optionalAuthMiddleware, async (req, res) => {
  try {
    const { shipping_name, shipping_address, shipping_phone, email, customer_email, notes, items } = req.body;

    if (!shipping_name || !shipping_address || !shipping_phone) {
      return res.status(400).json({ error: 'Full shipping name, address, and phone number are required.' });
    }

    const pool = await getPool();
    let userId = null;
    let customerEmail = (email || customer_email || '').trim().toLowerCase() || null;
    let customerName = shipping_name.trim();
    let customerPhone = shipping_phone.trim();

    if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    // 1. If user is authenticated, enrich profile details
    if (req.user && req.user.id) {
      userId = req.user.id;
      const userResult = await pool.request()
        .input('id', sql.Int, userId)
        .query('SELECT id, name, email, phone FROM Users WHERE id = @id');

      if (userResult.recordset.length > 0) {
        const u = userResult.recordset[0];
        customerEmail = customerEmail || (u.email ? u.email.toLowerCase() : null);
        customerName = u.name || customerName;
        customerPhone = u.phone || customerPhone;
      }
    }

    // 2. Retrieve & verify order items with authoritative DB pricing + stock
    let verifiedItems = [];

    if (Array.isArray(items) && items.length > 0) {
      for (const item of items) {
        const prodId = parseInt(item.product_id, 10);
        const varId = item.variant_id ? parseInt(item.variant_id, 10) : null;
        const qty = parseInt(item.quantity, 10);

        if (!prodId || isNaN(qty) || qty < 1) {
          return res.status(400).json({ error: 'Invalid product or quantity in order.' });
        }

        const prodRes = await pool.request()
          .input('prodId', sql.Int, prodId)
          .query('SELECT id, name, price, sale_price, image_url, stock FROM Products WHERE id = @prodId');

        if (prodRes.recordset.length === 0) {
          return res.status(400).json({ error: `Product #${prodId} is no longer available.` });
        }
        const prod = prodRes.recordset[0];

        let finalPrice = parseFloat(prod.sale_price || prod.price);
        let finalVariantName = 'Standard';
        let availableStock = parseInt(prod.stock ?? 0, 10);

        if (varId) {
          const varRes = await pool.request()
            .input('varId', sql.Int, varId)
            .query('SELECT id, variant_name, variant_price, stock FROM ProductVariants WHERE id = @varId');
          if (varRes.recordset.length > 0) {
            const v = varRes.recordset[0];
            finalPrice = parseFloat(v.variant_price);
            finalVariantName = v.variant_name;
            availableStock = parseInt(v.stock ?? 0, 10);
          }
        }

        // Safe stock validation
        if (availableStock < qty) {
          return res.status(400).json({
            error: availableStock <= 0
              ? `"${prod.name}" (${finalVariantName}) is currently out of stock.`
              : `Insufficient stock for "${prod.name}" (${finalVariantName}). Only ${availableStock} left.`
          });
        }

        verifiedItems.push({
          product_id: prod.id,
          product_name: prod.name,
          image_url: prod.image_url,
          variant_id: varId,
          variant_name: finalVariantName,
          variant_price: finalPrice,
          available_stock: availableStock,
          quantity: qty
        });
      }
    } else if (userId) {
      const cartResult = await pool.request()
        .input('userId', sql.Int, userId)
        .query(`
          SELECT ci.id as cart_item_id, ci.quantity, ci.product_id, ci.variant_id,
                 COALESCE(pv.variant_price, p.sale_price, p.price) as variant_price,
                 COALESCE(pv.variant_name, 'Standard') as variant_name,
                 COALESCE(pv.stock, p.stock) as available_stock,
                 p.name as product_name, p.image_url
          FROM CartItems ci
          LEFT JOIN ProductVariants pv ON ci.variant_id = pv.id
          JOIN Products p ON ci.product_id = p.id
          WHERE ci.user_id = @userId
        `);
      for (const row of cartResult.recordset) {
        if (parseInt(row.available_stock ?? 0, 10) < parseInt(row.quantity, 10)) {
          return res.status(400).json({
            error: `Insufficient stock for "${row.product_name}". Only ${row.available_stock} left.`
          });
        }
      }
      verifiedItems = cartResult.recordset;
    }

    if (verifiedItems.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty. Please select perfume products before ordering.' });
    }

    // 3. Server-side subtotal & delivery fee calculation
    let subtotal = 0;
    for (const item of verifiedItems) {
      const unitPrice = parseFloat(item.variant_price);
      if (isNaN(unitPrice) || unitPrice <= 0) {
        return res.status(400).json({ error: `Invalid pricing for item ${item.product_name}.` });
      }
      subtotal += unitPrice * item.quantity;
    }

    const deliverySettings = await getDeliverySettings();
    const totalQuantity = verifiedItems.reduce((sum, item) => sum + (parseInt(item.quantity, 10) || 1), 0);
    const deliveryFee = calculateDeliveryFee(totalQuantity, subtotal, deliverySettings);
    const discount = 0.00;
    const finalTotal = subtotal + deliveryFee - discount;
    const estimatedDeliveryDate = deliverySettings.estimated_delivery_days || '2-4 Business Days';

    // 4. Generate unique Order ID & Invoice Number
    const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const orderNumber = `LP-${dateStamp}-${randomCode}`;
    const invoiceNumber = `INV-${dateStamp}-${randomCode}`;

    // 5. Insert Order with initial status 'order_placed'
    const orderResult = await pool.request()
      .input('userId', sql.Int, userId || null)
      .input('orderNumber', sql.NVarChar, orderNumber)
      .input('invoiceNumber', sql.NVarChar, invoiceNumber)
      .input('customerEmail', sql.NVarChar, customerEmail || null)
      .input('subtotal', sql.Decimal(10, 2), subtotal)
      .input('deliveryFee', sql.Decimal(10, 2), deliveryFee)
      .input('discount', sql.Decimal(10, 2), discount)
      .input('total', sql.Decimal(10, 2), finalTotal)
      .input('status', sql.NVarChar, 'order_placed')
      .input('paymentMethod', sql.NVarChar, 'cod')
      .input('paymentStatus', sql.NVarChar, 'pending')
      .input('shippingName', sql.NVarChar, customerName)
      .input('shippingAddress', sql.NVarChar, shipping_address.trim())
      .input('shippingPhone', sql.NVarChar, customerPhone)
      .input('estimatedDeliveryDate', sql.NVarChar, estimatedDeliveryDate)
      .input('notes', sql.NVarChar, notes || null)
      .query(`
        INSERT INTO Orders (
          user_id, order_number, invoice_number, customer_email, subtotal, delivery_fee, discount, total,
          status, payment_method, payment_status, shipping_name, shipping_address, shipping_phone,
          estimated_delivery_date, notes, email_status, email_retry_count, status_updated_at
        )
        OUTPUT INSERTED.id, INSERTED.order_number, INSERTED.invoice_number, INSERTED.created_at
        VALUES (
          @userId, @orderNumber, @invoiceNumber, @customerEmail, @subtotal, @deliveryFee, @discount, @total,
          @status, @paymentMethod, @paymentStatus, @shippingName, @shippingAddress, @shippingPhone,
          @estimatedDeliveryDate, @notes, 'pending', 0, GETDATE()
        )
      `);

    const createdOrder = orderResult.recordset[0];
    const orderId = createdOrder.id;

    // 6. Log initial status in OrderStatusHistory
    await pool.request()
      .input('orderId', sql.Int, orderId)
      .input('status', sql.NVarChar, 'order_placed')
      .input('note', sql.NVarChar, 'Order placed successfully. Preparing for boutique confirmation.')
      .input('updatedBy', sql.NVarChar, 'Customer')
      .query(`
        INSERT INTO OrderStatusHistory (order_id, status, note, updated_by)
        VALUES (@orderId, @status, @note, @updatedBy)
      `);

    // 7. Insert OrderItems and decrement stock safely
    for (const item of verifiedItems) {
      await pool.request()
        .input('orderId', sql.Int, orderId)
        .input('productId', sql.Int, item.product_id)
        .input('variantId', sql.Int, item.variant_id || null)
        .input('variantName', sql.NVarChar, item.variant_name || null)
        .input('quantity', sql.Int, item.quantity)
        .input('price', sql.Decimal(10, 2), parseFloat(item.variant_price))
        .query(`
          INSERT INTO OrderItems (order_id, product_id, variant_id, variant_name, quantity, price)
          VALUES (@orderId, @productId, @variantId, @variantName, @quantity, @price)
        `);

      if (item.variant_id) {
        await pool.request()
          .input('variantId', sql.Int, item.variant_id)
          .input('quantity', sql.Int, item.quantity)
          .query(`
            UPDATE ProductVariants
            SET stock = CASE WHEN stock >= @quantity THEN stock - @quantity ELSE 0 END
            WHERE id = @variantId
          `);
      }

      await pool.request()
        .input('productId', sql.Int, item.product_id)
        .input('quantity', sql.Int, item.quantity)
        .query(`
          UPDATE Products
          SET stock = CASE WHEN stock >= @quantity THEN stock - @quantity ELSE 0 END
          WHERE id = @productId
        `);
    }

    // 8. Clear DB cart for authenticated users
    if (userId) {
      await pool.request()
        .input('userId', sql.Int, userId)
        .query('DELETE FROM CartItems WHERE user_id = @userId');
    }

    // 8.5. Persist & broadcast real-time Socket.IO + Mobile Push notification to all Admins
    const itemSummary = verifiedItems
      .slice(0, 2)
      .map(i => `${i.product_name}${i.quantity > 1 ? ` ×${i.quantity}` : ''}`)
      .join(', ') + (verifiedItems.length > 2 ? ` +${verifiedItems.length - 2} more` : '');

    createAndEmitAdminNotification({
      eventKey: `new_order_${orderId}`,
      type: 'new_order',
      title: 'New Perfume Order',
      message: `${orderNumber} · ${customerName} ordered ${itemSummary} (PKR ${finalTotal.toLocaleString()})`,
      orderId,
      orderNumber,
      customerName,
      itemCount: totalQuantity,
      orderTotal: finalTotal,
      orderStatus: 'order_placed'
    }).catch(e => console.error('⚠️ Real-time admin alert warning:', e.message));

    // 9. Send branded Order Confirmation Email (with PDF invoice attached) + SMS
    const emailItems = verifiedItems.map(item => ({
      product_name: item.product_name,
      variant_name: item.variant_name,
      quantity: item.quantity,
      price: parseFloat(item.variant_price),
      image_url: item.image_url
    }));

    sendOrderConfirmationNotifications({
      orderId,
      orderNumber,
      invoiceNumber,
      createdAt: createdOrder.created_at,
      estimatedDeliveryDate,
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      notes: notes || null,
      customer: { name: customerName, email: customerEmail, phone: customerPhone },
      shipping: { name: customerName, address: shipping_address.trim(), phone: customerPhone },
      items: emailItems,
      subtotal,
      deliveryFee,
      discount,
      total: finalTotal,
      orderDate: new Date(createdOrder.created_at).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' })
    })
      .then(async (notifResult) => {
        try {
          const updatePool = await getPool();
          if (notifResult.email && notifResult.email.success) {
            await updatePool.request()
              .input('orderId', sql.Int, orderId)
              .query(`UPDATE Orders SET email_status = 'sent', email_sent_at = GETDATE(), email_error = NULL WHERE id = @orderId`);
          } else if (notifResult.email && !notifResult.email.success) {
            await updatePool.request()
              .input('orderId', sql.Int, orderId)
              .input('err', sql.NVarChar, String(notifResult.email.error || 'Failed to dispatch email'))
              .query(`UPDATE Orders SET email_status = 'failed', email_error = @err, email_retry_count = email_retry_count + 1 WHERE id = @orderId`);
          }
        } catch (dbErr) {
          console.error('Failed to update order email status in DB:', dbErr.message);
        }
      })
      .catch((err) => console.error('⚠️ Notification error (non-fatal):', err.message));

    res.status(201).json({
      message: 'Your luxury perfume order has been placed successfully!',
      orderId,
      orderNumber,
      invoiceNumber,
      status: 'order_placed',
      statusLabel: 'Order Placed',
      total: finalTotal,
      subtotal,
      deliveryFee,
      estimatedDeliveryDate,
      customerEmail,
      paymentMethod: 'Cash on Delivery (COD)'
    });
  } catch (err) {
    console.error('Order creation error:', err);
    res.status(500).json({ error: 'Server error during order placement: ' + err.message });
  }
});

// GET /api/orders/track?orderNumber=LP-...&email=... - Secure Live Order Tracking
router.get('/track', async (req, res) => {
  try {
    const rawOrder = String(req.query.orderNumber || req.query.orderId || '').trim();
    const rawEmail = String(req.query.email || '').trim().toLowerCase();

    if (!rawOrder || !rawEmail) {
      return res.status(400).json({ error: 'Both Order ID and Email Address are required to track your order.' });
    }

    const pool = await getPool();
    const numericId = /^\d+$/.test(rawOrder) ? parseInt(rawOrder, 10) : -1;

    const orderRes = await pool.request()
      .input('orderNum', sql.NVarChar, rawOrder.toUpperCase())
      .input('numericId', sql.Int, numericId)
      .query(`
        SELECT o.*, u.name as user_name, u.email as user_email
        FROM Orders o
        LEFT JOIN Users u ON o.user_id = u.id
        WHERE UPPER(COALESCE(o.order_number, '')) = @orderNum OR o.id = @numericId
      `);

    if (orderRes.recordset.length === 0) {
      return res.status(404).json({ error: 'No order found with that Order ID. Please double-check and try again.' });
    }

    const order = orderRes.recordset[0];
    const orderEmail = (order.customer_email || order.user_email || '').trim().toLowerCase();

    if (!orderEmail || orderEmail !== rawEmail) {
      return res.status(403).json({ error: 'The email address does not match this Order ID.' });
    }

    const hydrated = await hydrateOrder(pool, order);
    res.json({ order: hydrated, trackingSteps: TRACKING_STEPS });
  } catch (err) {
    console.error('Order tracking error:', err);
    res.status(500).json({ error: 'Server error while tracking order.' });
  }
});

// POST /api/orders/lookup - Customer "My Orders" lookup by verified Email (+ phone or known order numbers)
router.post('/lookup', async (req, res) => {
  try {
    const rawEmail = String(req.body.email || '').trim().toLowerCase();
    const rawPhone = String(req.body.phone || '').trim();

    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const pool = await getPool();
    let query = `
      SELECT o.*, u.email as user_email
      FROM Orders o
      LEFT JOIN Users u ON o.user_id = u.id
      WHERE LOWER(COALESCE(o.customer_email, u.email, '')) = @email
    `;
    const request = pool.request().input('email', sql.NVarChar, rawEmail);

    if (rawPhone) {
      query += ` AND o.shipping_phone LIKE @phone`;
      request.input('phone', sql.NVarChar, `%${rawPhone.slice(-7)}%`);
    }

    query += ` ORDER BY o.created_at DESC`;
    const result = await request.query(query);

    const hydratedOrders = [];
    for (const row of result.recordset) {
      hydratedOrders.push(await hydrateOrder(pool, row));
    }

    res.json({ orders: hydratedOrders, trackingSteps: TRACKING_STEPS });
  } catch (err) {
    console.error('Customer orders lookup error:', err);
    res.status(500).json({ error: 'Server error looking up orders.' });
  }
});

// GET /api/orders/:orderRef/invoice - Secure PDF Invoice download for Customer
router.get('/:orderRef/invoice', optionalAuthMiddleware, async (req, res) => {
  try {
    const rawRef = String(req.params.orderRef || '').trim();
    const rawEmail = String(req.query.email || '').trim().toLowerCase();
    const numericId = /^\d+$/.test(rawRef) ? parseInt(rawRef, 10) : -1;

    const pool = await getPool();
    const orderRes = await pool.request()
      .input('orderNum', sql.NVarChar, rawRef.toUpperCase())
      .input('numericId', sql.Int, numericId)
      .query(`
        SELECT o.*, u.name as customer_name, u.email as user_email
        FROM Orders o
        LEFT JOIN Users u ON o.user_id = u.id
        WHERE UPPER(COALESCE(o.order_number, '')) = @orderNum OR o.id = @numericId
      `);

    if (orderRes.recordset.length === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const order = orderRes.recordset[0];
    const orderEmail = (order.customer_email || order.user_email || '').trim().toLowerCase();
    const isOwner = (req.user && order.user_id && req.user.id === order.user_id) ||
                    (rawEmail && orderEmail && rawEmail === orderEmail);

    if (!isOwner) {
      return res.status(403).json({ error: 'Please provide the verified email address for this order to download the invoice.' });
    }

    const hydrated = await hydrateOrder(pool, order);
    const pdfBuffer = await generateInvoicePdfBuffer(hydrated);
    const filename = `${hydrated.invoice_number}.pdf`;
    const disposition = req.query.inline === '1' ? 'inline' : 'attachment';

    res.status(200);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.end(pdfBuffer);
  } catch (err) {
    console.error('Customer invoice PDF error:', err);
    res.status(500).json({ error: 'Failed to generate invoice PDF.' });
  }
});

// GET /api/orders - Authenticated user's order history
router.get('/', authMiddleware, async (req, res) => {
  try {
    const pool = await getPool();
    const orders = await pool.request()
      .input('userId', sql.Int, req.user.id)
      .query('SELECT * FROM Orders WHERE user_id = @userId ORDER BY created_at DESC');

    const hydrated = [];
    for (const order of orders.recordset) {
      hydrated.push(await hydrateOrder(pool, order));
    }

    res.json(hydrated);
  } catch (err) {
    console.error('Orders fetch error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/orders/:id - Specific order details
router.get('/:id', optionalAuthMiddleware, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (isNaN(orderId)) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }
    const pool = await getPool();
    const orderRes = await pool.request()
      .input('orderId', sql.Int, orderId)
      .query('SELECT * FROM Orders WHERE id = @orderId');

    if (orderRes.recordset.length === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const hydrated = await hydrateOrder(pool, orderRes.recordset[0]);
    res.json(hydrated);
  } catch (err) {
    console.error('Order detail fetch error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

module.exports = router;
