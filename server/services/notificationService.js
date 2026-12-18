const nodemailer = require('nodemailer');
const { getPool, sql } = require('../config/db');
const { generateInvoicePdfBuffer } = require('./invoiceService');
const { buildOrderConfirmationEmail, buildOrderEventEmail } = require('./emailTemplates');
const { normalizeStatus, getStatusLabel } = require('../utils/orderStatuses');

/**
 * Lughmani Perfume Notification Service
 * - Uses environment variables exclusively (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM)
 * - Generates & attaches luxury PDF invoice on Order Confirmation
 * - Enforces idempotency via OrderNotificationLogs so duplicate notifications are never sent
 */

let transporter = null;
let etherealAccount = null;

async function getEmailTransporter() {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  if (user && pass) {
    if (host && host.toLowerCase().includes('gmail')) {
      transporter = nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
      console.log('📧 Email service initialized via Gmail (' + user + ')');
    } else if (host) {
      transporter = nodemailer.createTransport({ host, port, secure, auth: { user, pass } });
      console.log('📧 Email service initialized with SMTP host:', host);
    } else {
      transporter = nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
      console.log('📧 Email service initialized via Gmail (' + user + ')');
    }
  } else {
    // Safe preview mode when SMTP credentials are not configured in .env
    try {
      if (!etherealAccount) {
        etherealAccount = await nodemailer.createTestAccount();
      }
      transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: { user: etherealAccount.user, pass: etherealAccount.pass }
      });
      console.log('ℹ️  SMTP credentials not set in .env — using Ethereal preview inbox:', etherealAccount.user);
    } catch {
      transporter = {
        sendMail: async (mailOptions) => {
          console.log('\n=========================================================');
          console.log('📧 [LUGHMANI EMAIL NOTIFICATION (DEV PREVIEW)]');
          console.log(`To:      ${mailOptions.to}`);
          console.log(`Subject: ${mailOptions.subject}`);
          console.log(`Attachments: ${(mailOptions.attachments || []).map(a => a.filename).join(', ') || 'None'}`);
          console.log('=========================================================\n');
          return { messageId: 'dev-' + Date.now() };
        }
      };
    }
  }

  return transporter;
}

function resetTransporter() {
  transporter = null;
}

function normalizePhoneNumber(phone) {
  if (!phone) return '';
  const cleaned = String(phone).trim();
  if (cleaned.startsWith('03') && cleaned.length === 11) {
    return '+92' + cleaned.substring(1);
  }
  return cleaned;
}

async function sendSMS({ to, message }) {
  const normalizedTo = normalizePhoneNumber(to);
  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioToken = process.env.TWILIO_AUTH_TOKEN;
  const twilioFrom = process.env.TWILIO_PHONE_NUMBER;

  if (twilioSid && twilioToken && twilioFrom) {
    try {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`;
      const body = new URLSearchParams({ To: normalizedTo, From: twilioFrom, Body: message });
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: 'Basic ' + Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64'),
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: body.toString()
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Twilio SMS error');
      return { success: true, sid: data.sid, mode: 'live' };
    } catch (err) {
      return { success: false, error: err.message, mode: 'live' };
    }
  }

  console.log(`📱 [SMS LOG] To: ${normalizedTo} | ${message}`);
  return { success: true, mode: 'simulated', to: normalizedTo };
}

/**
 * Idempotency check: returns true if (orderId, eventKey) was ALREADY sent
 */
async function hasNotificationBeenSent(orderId, eventKey) {
  if (!orderId || !eventKey) return false;
  try {
    const pool = await getPool();
    const res = await pool.request()
      .input('orderId', sql.Int, parseInt(orderId, 10))
      .input('eventKey', sql.NVarChar, String(eventKey))
      .query(`SELECT id, status FROM OrderNotificationLogs WHERE order_id = @orderId AND event_key = @eventKey`);
    return res.recordset.length > 0 && res.recordset[0].status === 'sent';
  } catch (err) {
    console.error('Idempotency check warning:', err.message);
    return false;
  }
}

async function recordNotificationLog({ orderId, eventKey, recipientEmail, status, errorMessage = null }) {
  if (!orderId || !eventKey) return;
  try {
    const pool = await getPool();
    const existing = await pool.request()
      .input('orderId', sql.Int, parseInt(orderId, 10))
      .input('eventKey', sql.NVarChar, String(eventKey))
      .query(`SELECT id FROM OrderNotificationLogs WHERE order_id = @orderId AND event_key = @eventKey`);

    if (existing.recordset.length > 0) {
      await pool.request()
        .input('id', sql.Int, existing.recordset[0].id)
        .input('status', sql.NVarChar, status)
        .input('err', sql.NVarChar, errorMessage)
        .query(`UPDATE OrderNotificationLogs SET status = @status, error_message = @err WHERE id = @id`);
    } else {
      await pool.request()
        .input('orderId', sql.Int, parseInt(orderId, 10))
        .input('eventKey', sql.NVarChar, String(eventKey))
        .input('recipient', sql.NVarChar, recipientEmail || null)
        .input('status', sql.NVarChar, status)
        .input('err', sql.NVarChar, errorMessage)
        .query(`
          INSERT INTO OrderNotificationLogs (order_id, event_key, recipient_email, status, error_message)
          VALUES (@orderId, @eventKey, @recipient, @status, @err)
        `);
    }
  } catch (err) {
    console.error('Notification log write warning:', err.message);
  }
}

async function sendViaBrevoApi({ fromName, fromEmail, replyTo, to, subject, html, text, attachments = [] }) {
  const payload = {
    sender: { name: fromName, email: fromEmail },
    to: [{ email: to }],
    subject,
    htmlContent: html,
    textContent: text
  };
  if (replyTo) payload.replyTo = { email: replyTo };
  if (attachments.length > 0) {
    payload.attachment = attachments.map((a) => ({
      name: a.filename,
      content: Buffer.isBuffer(a.content) ? a.content.toString('base64') : Buffer.from(a.content).toString('base64')
    }));
  }

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': process.env.BREVO_API_KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Brevo API HTTP ${res.status}`);
  }
  return { success: true, messageId: data.messageId || 'brevo-' + Date.now(), provider: 'brevo-http' };
}

async function sendViaResendApi({ fromAddr, replyTo, to, subject, html, text, attachments = [] }) {
  const payload = {
    from: fromAddr,
    to: [to],
    subject,
    html,
    text
  };
  if (replyTo) payload.reply_to = replyTo;
  if (attachments.length > 0) {
    payload.attachments = attachments.map((a) => ({
      filename: a.filename,
      content: Buffer.isBuffer(a.content) ? a.content.toString('base64') : Buffer.from(a.content).toString('base64')
    }));
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Resend API HTTP ${res.status}`);
  }
  return { success: true, messageId: data.id || 'resend-' + Date.now(), provider: 'resend-http' };
}

async function sendEmail({ to, subject, html, text, attachments = [] }) {
  if (!to || !String(to).includes('@')) {
    return { success: false, error: 'Invalid or missing recipient email address.' };
  }
  try {
    const senderEmail = process.env.SMTP_USER || process.env.STORE_SUPPORT_EMAIL || 'Lughmaniperfumes@gmail.com';
    const fromAddr = process.env.SMTP_FROM || process.env.EMAIL_FROM || `Lughmani Perfume <${senderEmail}>`;
    const replyTo = senderEmail;

    // 1. HTTPS API Providers (Required on Render Free Tier where outbound SMTP ports 25/465/587 are blocked)
    if (process.env.BREVO_API_KEY) {
      const result = await sendViaBrevoApi({
        fromName: 'Lughmani Perfume',
        fromEmail: senderEmail,
        replyTo,
        to,
        subject,
        html,
        text,
        attachments
      });
      console.log(`✅ Email delivered via Brevo HTTPS API -> ${to} | Subject: "${subject}" | ID: ${result.messageId}`);
      return { ...result, previewUrl: null };
    }

    if (process.env.RESEND_API_KEY) {
      const result = await sendViaResendApi({
        fromAddr: process.env.RESEND_FROM || fromAddr,
        replyTo,
        to,
        subject,
        html,
        text,
        attachments
      });
      console.log(`✅ Email delivered via Resend HTTPS API -> ${to} | Subject: "${subject}" | ID: ${result.messageId}`);
      return { ...result, previewUrl: null };
    }

    // 2. Fallback: SMTP (Works locally & on paid servers with open SMTP ports)
    const mailer = await getEmailTransporter();
    const info = await mailer.sendMail({
      from: fromAddr,
      replyTo,
      to,
      subject,
      html,
      text,
      attachments,
      headers: { 'X-Auto-Response-Suppress': 'All' }
    });
    const previewUrl = nodemailer.getTestMessageUrl ? nodemailer.getTestMessageUrl(info) : null;
    if (previewUrl) {
      console.log(`🔗 Email Preview URL (${to}): ${previewUrl}`);
    } else {
      console.log(`✅ Email delivered via SMTP -> ${to} | Subject: "${subject}" | Response: ${info.response || info.messageId}`);
    }
    return { success: true, messageId: info.messageId, previewUrl: previewUrl || null };
  } catch (err) {
    console.error(`❌ Email send failed (${to}):`, err.message);
    return { success: false, error: err.message };
  }
}

/**
 * 1. Send Order Confirmation Email (with PDF Invoice attachment) + SMS
 *    Idempotent per order_id using event_key = 'order_placed'
 */
async function sendOrderConfirmationNotifications(orderData) {
  const results = { email: null, sms: null };
  const orderId = orderData.orderId;
  const orderNumber = orderData.orderNumber || `LP-${String(orderId).padStart(6, '0')}`;
  const invoiceNumber = orderData.invoiceNumber || `INV-${orderNumber.replace(/^LP-/, '')}`;
  const eventKey = 'order_placed';

  if (orderData.customer?.email) {
    const alreadySent = await hasNotificationBeenSent(orderId, eventKey);
    if (alreadySent) {
      results.email = { success: true, skipped: true, reason: 'duplicate_event' };
    } else {
      const smtpUser = (process.env.SMTP_USER || '').toLowerCase();
      const isFreeGmail = smtpUser.endsWith('@gmail.com');
      const shouldAttachPdf =
        process.env.ATTACH_PDF_IN_EMAIL === 'true'
          ? true
          : process.env.ATTACH_PDF_IN_EMAIL === 'false'
            ? false
            : !isFreeGmail;

      let attachments = [];
      if (shouldAttachPdf) {
        try {
          const pdfBuffer = await generateInvoicePdfBuffer({
            id: orderId,
            order_number: orderNumber,
            invoice_number: invoiceNumber,
            created_at: orderData.createdAt || new Date().toISOString(),
            status: 'order_placed',
            payment_method: orderData.paymentMethod || 'cod',
            payment_status: orderData.paymentStatus || 'pending',
            shipping_name: orderData.shipping?.name || orderData.customer?.name,
            customer_name: orderData.customer?.name,
            customer_email: orderData.customer?.email,
            shipping_phone: orderData.shipping?.phone || orderData.customer?.phone,
            shipping_address: orderData.shipping?.address,
            estimated_delivery_date: orderData.estimatedDeliveryDate || null,
            subtotal: orderData.subtotal,
            delivery_fee: orderData.deliveryFee,
            discount: orderData.discount || 0,
            total: orderData.total,
            notes: orderData.notes || null,
            items: orderData.items || []
          });
          attachments.push({
            filename: `${invoiceNumber}.pdf`,
            content: pdfBuffer,
            contentType: 'application/pdf'
          });
        } catch (pdfErr) {
          console.error('⚠️ PDF invoice generation failed (sending email without PDF):', pdfErr.message);
        }
      }

      const tpl = buildOrderConfirmationEmail({ ...orderData, pdfAttached: attachments.length > 0 });
      results.email = await sendEmail({
        to: orderData.customer.email,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        attachments
      });

      await recordNotificationLog({
        orderId,
        eventKey,
        recipientEmail: orderData.customer.email,
        status: results.email.success ? 'sent' : 'failed',
        errorMessage: results.email.error || null
      });
    }
  }

  const phone = orderData.shipping?.phone || orderData.customer?.phone;
  if (phone) {
    const smsText = `Lughmani Perfume: Thank you ${orderData.customer?.name || ''}! Order ${orderNumber} placed. Total: PKR ${parseFloat(orderData.total || 0).toLocaleString()} (COD).`;
    results.sms = await sendSMS({ to: phone, message: smsText });
  }

  return results;
}

/**
 * 2. Send Order Status / Payment Update Email + SMS (Idempotent per order + eventKey)
 */
async function sendOrderStatusNotification({
  orderId,
  orderNumber,
  status,
  eventType,
  customerName,
  customerEmail,
  customerPhone,
  total,
  courierName,
  trackingNumber,
  estimatedDeliveryDate,
  note
}) {
  const canonicalEvent = eventType || normalizeStatus(status);
  const resolvedOrderNumber = orderNumber || `LP-${String(orderId).padStart(6, '0')}`;
  const eventKey = `event_${canonicalEvent}`;
  const results = { email: null, sms: null };

  if (customerEmail) {
    const alreadySent = await hasNotificationBeenSent(orderId, eventKey);
    if (alreadySent) {
      results.email = { success: true, skipped: true, reason: 'duplicate_event' };
    } else {
      const tpl = buildOrderEventEmail({
        eventType: canonicalEvent,
        orderNumber: resolvedOrderNumber,
        customerName,
        customerEmail,
        total,
        courierName,
        trackingNumber,
        estimatedDeliveryDate,
        note
      });

      results.email = await sendEmail({
        to: customerEmail,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text
      });

      await recordNotificationLog({
        orderId,
        eventKey,
        recipientEmail: customerEmail,
        status: results.email.success ? 'sent' : 'failed',
        errorMessage: results.email.error || null
      });
    }
  }

  if (customerPhone) {
    const label = canonicalEvent === 'payment_paid' ? 'Payment Confirmed' : getStatusLabel(canonicalEvent);
    const trackInfo = trackingNumber ? ` Tracking: ${trackingNumber}${courierName ? ` (${courierName})` : ''}.` : '';
    results.sms = await sendSMS({
      to: customerPhone,
      message: `Lughmani Perfume: Order ${resolvedOrderNumber} is now ${label}.${trackInfo}`
    });
  }

  return results;
}

/**
 * 3. Test Email & SMS (used by Admin Settings test button if invoked)
 */
async function sendTestNotification({ email, phone, customerName = 'Valued Customer' }) {
  const testOrderNumber = 'LP-TEST-' + Math.floor(1000 + Math.random() * 9000);
  const tpl = buildOrderConfirmationEmail({
    orderId: 0,
    orderNumber: testOrderNumber,
    customer: { name: customerName, email, phone },
    shipping: { name: customerName, address: 'Test Address, Pakistan', phone },
    items: [{ product_name: 'Royal Oud Extrait', variant_name: '100ml', quantity: 1, price: 6500 }],
    subtotal: 6500,
    deliveryFee: 250,
    discount: 0,
    total: 6750,
    orderDate: new Date().toLocaleString()
  });

  const emailRes = email ? await sendEmail({ to: email, subject: tpl.subject, html: tpl.html, text: tpl.text }) : null;
  const smsRes = phone ? await sendSMS({ to: phone, message: `Lughmani Perfume Test Alert for ${testOrderNumber}` }) : null;
  return { email: emailRes, sms: smsRes };
}

module.exports = {
  sendOrderConfirmationNotifications,
  sendOrderStatusNotification,
  sendTestNotification,
  sendEmail,
  sendSMS,
  resetTransporter
};
