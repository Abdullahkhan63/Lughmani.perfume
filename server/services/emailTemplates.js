const { getStatusLabel } = require('../utils/orderStatuses');

const FRONTEND_URL = () => (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isPublicHttpsUrl(url) {
  return /^https:\/\//i.test(url) && !/localhost|127\.0\.0\.1/i.test(url);
}

function buildTrackUrl(orderNumber, email) {
  const baseUrl = FRONTEND_URL();
  // Never embed http://localhost links in emails (major Gmail spam trigger)
  if (!isPublicHttpsUrl(baseUrl)) return null;
  const params = new URLSearchParams();
  if (orderNumber) params.set('order', orderNumber);
  if (email) params.set('email', email);
  return `${baseUrl}/track-order?${params.toString()}`;
}

function getSupportEmail() {
  return process.env.SMTP_USER || process.env.STORE_SUPPORT_EMAIL || 'Lughmaniperfumes@gmail.com';
}

function buildAbsoluteImageUrl(imgUrl) {
  if (!imgUrl) return null;
  // Only include publicly reachable HTTPS images in emails (avoid localhost URLs which trigger spam filters & broken icons)
  if (/^https:\/\//i.test(imgUrl) && !/localhost|127\.0\.0\.1/i.test(imgUrl)) return imgUrl;
  return null;
}

/**
 * Shared luxury responsive email shell for Lughmani Perfume
 */
function wrapLuxuryEmail({ title, badgeText, badgeBg = '#C9A96E', badgeColor = '#1E1B18', bodyHtml, trackUrl, orderNumber }) {
  const supportEmail = getSupportEmail();
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    @media only screen and (max-width: 600px) {
      .lp-container { width: 100% !important; padding: 12px !important; }
      .lp-pad { padding: 22px 18px !important; }
      .lp-stack td { display: block !important; width: 100% !important; text-align: left !important; padding-bottom: 8px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#F5EFE8;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;color:#1E1B18;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F5EFE8;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" class="lp-container" width="620" cellspacing="0" cellpadding="0" border="0" style="max-width:620px;width:100%;background-color:#FFFFFF;border:1px solid #E6DDD2;border-radius:6px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="background-color:#1E1B18;padding:30px 28px;text-align:center;border-bottom:3px solid #C9A96E;">
              <div style="display:inline-block;width:44px;height:44px;line-height:44px;border:1.5px solid #C9A96E;color:#C9A96E;font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:700;margin-bottom:10px;">L</div>
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:22px;letter-spacing:4px;color:#FBF9F7;font-weight:700;">LUGHMANI PERFUME</div>
              <div style="font-size:10px;letter-spacing:2.4px;color:#C9A96E;text-transform:uppercase;margin-top:6px;">Haute Parfumerie &bull; Extrait de Parfum</div>
            </td>
          </tr>

          <!-- Status Pill -->
          ${badgeText ? `
          <tr>
            <td style="padding:24px 28px 0;text-align:center;">
              <span style="display:inline-block;background-color:${badgeBg};color:${badgeColor};font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;padding:7px 18px;border-radius:999px;">
                ${escapeHtml(badgeText)}
              </span>
            </td>
          </tr>` : ''}

          <!-- Main Body -->
          <tr>
            <td class="lp-pad" style="padding:24px 32px 30px;">
              ${bodyHtml}

              ${trackUrl ? `
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:26px;">
                <tr>
                  <td align="center">
                    <a href="${escapeHtml(trackUrl)}" target="_blank" style="display:inline-block;background-color:#1E1B18;color:#C9A96E;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;padding:15px 34px;border-radius:3px;border:1px solid #1E1B18;">
                      Track My Order &rarr;
                    </a>
                  </td>
                </tr>
              </table>` : (orderNumber ? `
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:22px;background-color:#F5EFE8;border:1px solid #E6DDD2;border-radius:4px;">
                <tr>
                  <td style="padding:14px 18px;text-align:center;font-size:13px;color:#4A433D;">
                    Track your order anytime on the Lughmani Perfume website using Order ID: <strong style="color:#1E1B18;">${escapeHtml(orderNumber)}</strong>
                  </td>
                </tr>
              </table>` : '')}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#1E1B18;padding:22px 28px;text-align:center;border-top:2px solid #C9A96E;">
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:13px;color:#FBF9F7;margin-bottom:6px;">
                Thank you for choosing Lughmani Perfume
              </div>
              <div style="font-size:11px;color:#B8AEA4;line-height:1.6;">
                Support: 0337 3746373 &bull; ${escapeHtml(supportEmail)}<br />
                Nationwide Cash on Delivery across Pakistan &bull; &copy; ${new Date().getFullYear()} Lughmani Perfume
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * 1. Order Confirmation Email Template (with items, images, totals, shipping, and Track button)
 */
function buildOrderConfirmationEmail(data) {
  const orderNumber = data.orderNumber || `LP-${String(data.orderId).padStart(6, '0')}`;
  const customerName = data.customer?.name || data.shipping?.name || 'Valued Customer';
  const customerEmail = data.customer?.email || '';
  const trackUrl = buildTrackUrl(orderNumber, customerEmail);
  const items = Array.isArray(data.items) ? data.items : [];

  const itemRows = items.map((item) => {
    const imgUrl = buildAbsoluteImageUrl(item.image_url);
    const unitPrice = parseFloat(item.price || item.variant_price || 0);
    const qty = parseInt(item.quantity || 1);
    const lineTotal = unitPrice * qty;
    return `
      <tr>
        <td style="padding:12px 8px;border-bottom:1px solid #EFE8DF;vertical-align:middle;">
          <table role="presentation" cellspacing="0" cellpadding="0" border="0">
            <tr>
              ${imgUrl ? `<td style="padding-right:12px;"><img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(item.product_name)}" width="48" height="48" style="display:block;width:48px;height:48px;object-fit:cover;border-radius:4px;border:1px solid #E6DDD2;" /></td>` : ''}
              <td>
                <div style="font-weight:700;font-size:14px;color:#1E1B18;">${escapeHtml(item.product_name)}</div>
                <div style="font-size:12px;color:#7A7067;margin-top:2px;">${escapeHtml(item.variant_name || 'Standard')}</div>
              </td>
            </tr>
          </table>
        </td>
        <td align="center" style="padding:12px 8px;border-bottom:1px solid #EFE8DF;font-size:13px;color:#4A433D;">&times;${qty}</td>
        <td align="right" style="padding:12px 8px;border-bottom:1px solid #EFE8DF;font-size:13px;color:#4A433D;">PKR ${unitPrice.toLocaleString()}</td>
        <td align="right" style="padding:12px 8px;border-bottom:1px solid #EFE8DF;font-size:13px;font-weight:700;color:#1E1B18;">PKR ${lineTotal.toLocaleString()}</td>
      </tr>`;
  }).join('');

  const subtotal = parseFloat(data.subtotal ?? 0);
  const deliveryFee = parseFloat(data.deliveryFee ?? 0);
  const discount = parseFloat(data.discount ?? 0);
  const total = parseFloat(data.total ?? 0);

  const bodyHtml = `
    <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:24px;color:#1E1B18;margin:0 0 10px;text-align:center;">
      Thank You for Your Order, ${escapeHtml(customerName)}!
    </h1>
    <p style="font-size:14px;color:#5C544C;line-height:1.65;text-align:center;margin:0 0 22px;">
      We have received your luxury fragrance order and our atelier is preparing it with care.${data.pdfAttached ? ' Your official PDF invoice is attached to this email.' : ' You can download your official PDF invoice anytime from our Order Tracking page.'}
    </p>

    <!-- Order Meta Grid -->
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FBF9F7;border:1px solid #E6DDD2;border-radius:4px;margin-bottom:22px;">
      <tr>
        <td style="padding:16px 18px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="lp-stack">
            <tr>
              <td style="font-size:12px;color:#7A7067;padding-bottom:6px;">
                <strong style="color:#9C784E;text-transform:uppercase;letter-spacing:1px;">Order ID</strong><br />
                <span style="font-size:15px;font-weight:700;color:#1E1B18;">${escapeHtml(orderNumber)}</span>
              </td>
              <td style="font-size:12px;color:#7A7067;padding-bottom:6px;" align="right">
                <strong style="color:#9C784E;text-transform:uppercase;letter-spacing:1px;">Order Date</strong><br />
                <span style="font-size:13px;color:#1E1B18;">${escapeHtml(data.orderDate || new Date().toLocaleString())}</span>
              </td>
            </tr>
            ${data.estimatedDeliveryDate ? `
            <tr>
              <td colspan="2" style="padding-top:8px;border-top:1px solid #EFE8DF;font-size:12px;color:#5C544C;">
                <strong style="color:#9C784E;">Estimated Delivery:</strong> ${escapeHtml(data.estimatedDeliveryDate)}
              </td>
            </tr>` : ''}
          </table>
        </td>
      </tr>
    </table>

    <!-- Ordered Items -->
    <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;color:#9C784E;text-transform:uppercase;margin-bottom:10px;">Ordered Fragrances</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;margin-bottom:18px;">
      <thead>
        <tr style="background-color:#F5EFE8;">
          <th align="left" style="padding:10px 8px;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#4A433D;">Perfume</th>
          <th align="center" style="padding:10px 8px;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#4A433D;">Qty</th>
          <th align="right" style="padding:10px 8px;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#4A433D;">Price</th>
          <th align="right" style="padding:10px 8px;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#4A433D;">Total</th>
        </tr>
      </thead>
      <tbody>${itemRows}</tbody>
    </table>

    <!-- Totals -->
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:22px;">
      <tr>
        <td style="padding:5px 0;font-size:13px;color:#6E655D;">Subtotal</td>
        <td align="right" style="padding:5px 0;font-size:13px;color:#1E1B18;font-weight:600;">PKR ${subtotal.toLocaleString()}</td>
      </tr>
      <tr>
        <td style="padding:5px 0;font-size:13px;color:#6E655D;">Delivery Charges</td>
        <td align="right" style="padding:5px 0;font-size:13px;color:#1E1B18;font-weight:600;">${deliveryFee === 0 ? 'FREE' : `PKR ${deliveryFee.toLocaleString()}`}</td>
      </tr>
      ${discount > 0 ? `
      <tr>
        <td style="padding:5px 0;font-size:13px;color:#15803D;">Discount</td>
        <td align="right" style="padding:5px 0;font-size:13px;color:#15803D;font-weight:600;">-PKR ${discount.toLocaleString()}</td>
      </tr>` : ''}
      <tr>
        <td style="padding:12px 0 4px;border-top:2px solid #1E1B18;font-size:15px;font-weight:700;color:#1E1B18;">Final Amount</td>
        <td align="right" style="padding:12px 0 4px;border-top:2px solid #1E1B18;font-size:17px;font-weight:700;color:#9C784E;">PKR ${total.toLocaleString()}</td>
      </tr>
    </table>

    <!-- Shipping Address -->
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FBF9F7;border:1px solid #E6DDD2;border-radius:4px;">
      <tr>
        <td style="padding:16px 18px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;color:#9C784E;text-transform:uppercase;margin-bottom:8px;">Shipping Address</div>
          <div style="font-size:13.5px;color:#1E1B18;line-height:1.6;">
            <strong>${escapeHtml(data.shipping?.name || customerName)}</strong><br />
            ${escapeHtml(data.shipping?.address || '')}<br />
            Phone: ${escapeHtml(data.shipping?.phone || data.customer?.phone || '')}
          </div>
        </td>
      </tr>
    </table>
  `;

  const plainItems = items.map(it => `- ${it.product_name} (${it.variant_name || 'Standard'}) x${it.quantity}: PKR ${(parseFloat(it.price || it.variant_price || 0) * parseInt(it.quantity || 1)).toLocaleString()}`).join('\n');

  return {
    subject: `Order Confirmation ${orderNumber} - Lughmani Perfume`,
    html: wrapLuxuryEmail({
      title: `Order Confirmation ${orderNumber}`,
      badgeText: 'Order Placed',
      bodyHtml,
      trackUrl,
      orderNumber
    }),
    text: `Hi ${customerName},\n\nThank you for your order with Lughmani Perfume.\n\nOrder ID: ${orderNumber}\nOrder Date: ${data.orderDate || new Date().toLocaleString()}\n\nItems:\n${plainItems}\n\nSubtotal: PKR ${subtotal.toLocaleString()}\nDelivery Charges: ${deliveryFee === 0 ? 'FREE' : `PKR ${deliveryFee.toLocaleString()}`}\nFinal Amount: PKR ${total.toLocaleString()}\n\nShipping Address:\n${data.shipping?.name || customerName}\n${data.shipping?.address || ''}\nPhone: ${data.shipping?.phone || data.customer?.phone || ''}\n${trackUrl ? `\nTrack your order: ${trackUrl}\n` : `\nUse Order ID ${orderNumber} on our website to track your order.\n`}${data.pdfAttached ? '\nYour official PDF invoice is attached.\n' : '\nYou can download your PDF invoice anytime from the Order Tracking page.\n'}\nRegards,\nLughmani Perfume`
  };
}

/**
 * 2-9. Dedicated Templates for Status Updates, Payment Confirmation, Cancellation, & Refunds
 */
const STATUS_TEMPLATE_CONFIG = {
  order_confirmed: {
    badge: 'Order Confirmed',
    badgeBg: '#1E1B18',
    badgeColor: '#C9A96E',
    headline: 'Your Order Has Been Confirmed',
    message: 'Great news! Our boutique has verified your order and scheduled it for preparation.'
  },
  processing: {
    badge: 'Order Processing',
    badgeBg: '#B8926A',
    badgeColor: '#FFFFFF',
    headline: 'Your Fragrances Are Being Prepared',
    message: 'Our perfumery team is carefully inspecting and preparing your bottles for dispatch.'
  },
  packed: {
    badge: 'Order Packed',
    badgeBg: '#7C5E3C',
    badgeColor: '#FFFFFF',
    headline: 'Your Luxury Parcel Is Packed',
    message: 'Your Lughmani Perfume order has been securely packaged in protective luxury wrapping and is awaiting courier pickup.'
  },
  dispatched: {
    badge: 'Order Dispatched',
    badgeBg: '#1D4ED8',
    badgeColor: '#FFFFFF',
    headline: 'Your Order Is On Its Way!',
    message: 'Your parcel has been handed over to our courier partner and is now in transit to your shipping address.'
  },
  out_for_delivery: {
    badge: 'Out for Delivery',
    badgeBg: '#047857',
    badgeColor: '#FFFFFF',
    headline: 'Arriving Today — Out for Delivery',
    message: 'Our courier is out for delivery in your area. Please keep your phone accessible to receive your parcel.'
  },
  delivered: {
    badge: 'Order Delivered',
    badgeBg: '#15803D',
    badgeColor: '#FFFFFF',
    headline: 'Your Lughmani Perfume Has Arrived!',
    message: 'Your order has been delivered. We hope your new signature scent brings timeless elegance to every moment.'
  },
  cancelled: {
    badge: 'Order Cancelled',
    badgeBg: '#B91C1C',
    badgeColor: '#FFFFFF',
    headline: 'Your Order Has Been Cancelled',
    message: 'This order has been cancelled. If you have any questions or placed this by mistake, please reach out to our support team.'
  },
  returned: {
    badge: 'Order Returned',
    badgeBg: '#92400E',
    badgeColor: '#FFFFFF',
    headline: 'Your Return Has Been Recorded',
    message: 'We have updated your order status to Returned. Our team will follow up with you regarding next steps.'
  },
  refunded: {
    badge: 'Refund Confirmed',
    badgeBg: '#0F766E',
    badgeColor: '#FFFFFF',
    headline: 'Your Refund Has Been Processed',
    message: 'Your refund for this order has been processed. Depending on your payment method, it may take 2–5 business days to reflect.'
  },
  payment_paid: {
    badge: 'Payment Confirmed',
    badgeBg: '#15803D',
    badgeColor: '#FFFFFF',
    headline: 'Payment Received — Thank You',
    message: 'We have confirmed payment for your Lughmani Perfume order. You can download your updated receipt anytime from your order tracking page.'
  }
};

function buildOrderEventEmail({ eventType, orderNumber, customerName, customerEmail, total, courierName, trackingNumber, estimatedDeliveryDate, note }) {
  const cfg = STATUS_TEMPLATE_CONFIG[eventType] || {
    badge: getStatusLabel(eventType),
    badgeBg: '#C9A96E',
    badgeColor: '#1E1B18',
    headline: `Order Status Updated: ${getStatusLabel(eventType)}`,
    message: `Your Lughmani Perfume order status has been updated to ${getStatusLabel(eventType)}.`
  };

  const trackUrl = buildTrackUrl(orderNumber, customerEmail);

  const shipmentBlock = (courierName || trackingNumber || estimatedDeliveryDate) ? `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FBF9F7;border:1px solid #E6DDD2;border-radius:4px;margin-top:18px;">
      <tr>
        <td style="padding:16px 18px;font-size:13.5px;color:#1E1B18;line-height:1.7;">
          <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;color:#9C784E;text-transform:uppercase;margin-bottom:6px;">Shipment Details</div>
          ${courierName ? `<div><strong>Courier Partner:</strong> ${escapeHtml(courierName)}</div>` : ''}
          ${trackingNumber ? `<div><strong>Tracking Number:</strong> <span style="font-family:monospace;font-weight:700;color:#9C784E;">${escapeHtml(trackingNumber)}</span></div>` : ''}
          ${estimatedDeliveryDate ? `<div><strong>Estimated Delivery:</strong> ${escapeHtml(estimatedDeliveryDate)}</div>` : ''}
        </td>
      </tr>
    </table>` : '';

  const noteBlock = note ? `
    <div style="margin-top:16px;padding:12px 16px;background-color:#F5EFE8;border-left:3px solid #C9A96E;font-size:13px;color:#4A433D;line-height:1.55;">
      <strong>Note from Lughmani Atelier:</strong> ${escapeHtml(note)}
    </div>` : '';

  const bodyHtml = `
    <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:23px;color:#1E1B18;margin:0 0 10px;text-align:center;">
      ${escapeHtml(cfg.headline)}
    </h1>
    <p style="font-size:14px;color:#5C544C;line-height:1.65;text-align:center;margin:0 0 20px;">
      Dear ${escapeHtml(customerName || 'Valued Customer')},<br />
      ${escapeHtml(cfg.message)}
    </p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FBF9F7;border:1px solid #E6DDD2;border-radius:4px;">
      <tr>
        <td style="padding:16px 18px;font-size:13.5px;color:#1E1B18;line-height:1.7;">
          <div><strong>Order ID:</strong> <span style="color:#9C784E;font-weight:700;">${escapeHtml(orderNumber)}</span></div>
          <div><strong>Current Status:</strong> ${escapeHtml(cfg.badge)}</div>
          ${total !== undefined && total !== null ? `<div><strong>Order Total:</strong> PKR ${parseFloat(total).toLocaleString()}</div>` : ''}
        </td>
      </tr>
    </table>

    ${shipmentBlock}
    ${noteBlock}
  `;

  return {
    subject: `${cfg.badge} (${orderNumber}) - Lughmani Perfume`,
    html: wrapLuxuryEmail({
      title: `${cfg.badge} - ${orderNumber}`,
      badgeText: cfg.badge,
      badgeBg: cfg.badgeBg,
      badgeColor: cfg.badgeColor,
      bodyHtml,
      trackUrl,
      orderNumber
    }),
    text: `Hi ${customerName || 'Valued Customer'},\n\n${cfg.headline}\nOrder ID: ${orderNumber}\nStatus: ${cfg.badge}\n${cfg.message}\n${courierName ? `Courier: ${courierName}\n` : ''}${trackingNumber ? `Tracking Number: ${trackingNumber}\n` : ''}${estimatedDeliveryDate ? `Estimated Delivery: ${estimatedDeliveryDate}\n` : ''}${note ? `Note: ${note}\n` : ''}${trackUrl ? `\nTrack your order: ${trackUrl}\n` : ''}\nRegards,\nLughmani Perfume`
  };
}

module.exports = {
  buildOrderConfirmationEmail,
  buildOrderEventEmail,
  buildTrackUrl
};

