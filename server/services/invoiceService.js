const PDFDocument = require('pdfkit');
const { getStatusLabel } = require('../utils/orderStatuses');

/**
 * Generates a luxury Lughmani Perfume PDF Invoice / Receipt as a Buffer.
 * Used both as an email attachment and for Customer/Admin PDF downloads.
 */
function generateInvoicePdfBuffer(order) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Title: `Invoice ${order.invoice_number || order.order_number || order.id}`, Author: 'Lughmani Perfume' } });
      const chunks = [];

      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const orderNumber = order.order_number || `LP-${String(order.id).padStart(6, '0')}`;
      const invoiceNumber = order.invoice_number || `INV-${orderNumber.replace(/^LP-/, '')}`;
      const orderDate = order.created_at
        ? new Date(order.created_at).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' })
        : new Date().toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' });

      const statusLabel = getStatusLabel(order.status);
      const paymentMethodLabel = (order.payment_method || 'cod').toLowerCase() === 'cod'
        ? 'Cash on Delivery (COD)'
        : String(order.payment_method).toUpperCase();
      const paymentStatusLabel = (order.payment_status || 'pending').charAt(0).toUpperCase() + (order.payment_status || 'pending').slice(1);

      const subtotal = parseFloat(order.subtotal ?? 0);
      const deliveryFee = parseFloat(order.delivery_fee ?? 0);
      const discount = parseFloat(order.discount ?? 0);
      const total = parseFloat(order.total ?? (subtotal + deliveryFee - discount));

      const pageWidth = doc.page.width;
      const contentWidth = pageWidth - 96;

      // ─── LUXURY HEADER BAND ───
      doc.rect(0, 0, pageWidth, 118).fill('#1E1B18');
      doc.rect(0, 118, pageWidth, 3).fill('#C9A96E');

      // Brand Monogram Box
      doc.rect(48, 28, 52, 52).lineWidth(1.5).stroke('#C9A96E');
      doc.font('Times-Bold').fontSize(26).fillColor('#C9A96E').text('L', 48, 40, { width: 52, align: 'center' });

      // Brand Title & Contact
      doc.font('Times-Bold').fontSize(22).fillColor('#FBF9F7').text('LUGHMANI PERFUME', 114, 30);
      doc.font('Helvetica').fontSize(8.5).fillColor('#C9A96E').text('HAUTE PARFUMERIE  •  EXTRAIT DE PARFUM', 114, 56, { characterSpacing: 1.5 });
      doc.font('Helvetica').fontSize(8.5).fillColor('#C8BEB3').text('Phone: 0337 3746373  |  Email: Lughmaniperfumes@gmail.com  |  Pakistan', 114, 72);

      // Right Invoice Label
      doc.font('Times-Bold').fontSize(18).fillColor('#C9A96E').text('INVOICE', 400, 32, { width: 147, align: 'right' });
      doc.font('Helvetica').fontSize(9).fillColor('#FBF9F7').text(invoiceNumber, 360, 56, { width: 187, align: 'right' });
      doc.font('Helvetica').fontSize(8.5).fillColor('#C8BEB3').text(`Order ID: ${orderNumber}`, 360, 72, { width: 187, align: 'right' });

      // ─── META & CUSTOMER DETAILS ───
      let y = 144;

      // Left Box: Customer & Shipping
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#9C784E').text('BILLED & SHIPPED TO', 48, y, { characterSpacing: 1.2 });
      y += 16;
      doc.font('Helvetica-Bold').fontSize(11).fillColor('#1E1B18').text(order.shipping_name || order.customer_name || 'Valued Customer', 48, y);
      y += 16;
      doc.font('Helvetica').fontSize(9.5).fillColor('#4A433D');
      if (order.customer_email) {
        doc.text(`Email: ${order.customer_email}`, 48, y);
        y += 14;
      }
      if (order.shipping_phone || order.customer_phone) {
        doc.text(`Phone: ${order.shipping_phone || order.customer_phone}`, 48, y);
        y += 14;
      }
      if (order.shipping_address) {
        doc.text(`Address: ${order.shipping_address}`, 48, y, { width: 255 });
        y += doc.heightOfString(`Address: ${order.shipping_address}`, { width: 255 }) + 6;
      }

      // Right Box: Order & Payment Summary
      let ry = 144;
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#9C784E').text('ORDER INFORMATION', 330, ry, { characterSpacing: 1.2 });
      ry += 16;
      const metaPairs = [
        ['Order Date:', orderDate],
        ['Order Status:', statusLabel],
        ['Payment Method:', paymentMethodLabel],
        ['Payment Status:', paymentStatusLabel]
      ];
      if (order.estimated_delivery_date) {
        metaPairs.push(['Est. Delivery:', order.estimated_delivery_date]);
      }
      if (order.courier_name) {
        metaPairs.push(['Courier:', order.courier_name]);
      }
      if (order.tracking_number) {
        metaPairs.push(['Tracking #:', order.tracking_number]);
      }

      for (const [label, val] of metaPairs) {
        doc.font('Helvetica-Bold').fontSize(9).fillColor('#6E655D').text(label, 330, ry, { width: 92 });
        doc.font('Helvetica').fontSize(9).fillColor('#1E1B18').text(String(val), 424, ry, { width: 123, align: 'right' });
        ry += 14;
      }

      // Divider
      let tableTop = Math.max(y, ry) + 20;
      doc.moveTo(48, tableTop).lineTo(pageWidth - 48, tableTop).lineWidth(1).stroke('#E6DDD2');
      tableTop += 14;

      // ─── ITEMS TABLE HEADER ───
      doc.rect(48, tableTop, contentWidth, 26).fill('#F5EFE8');
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#1E1B18');
      doc.text('#', 56, tableTop + 8, { width: 24 });
      doc.text('FRAGRANCE / ITEM', 82, tableTop + 8, { width: 210 });
      doc.text('SIZE', 296, tableTop + 8, { width: 65 });
      doc.text('QTY', 364, tableTop + 8, { width: 35, align: 'center' });
      doc.text('UNIT PRICE', 402, tableTop + 8, { width: 70, align: 'right' });
      doc.text('TOTAL', 474, tableTop + 8, { width: 68, align: 'right' });

      let rowY = tableTop + 34;
      const items = Array.isArray(order.items) ? order.items : [];

      items.forEach((item, idx) => {
        const unitPrice = parseFloat(item.price || item.variant_price || 0);
        const qty = parseInt(item.quantity || 1);
        const lineTotal = unitPrice * qty;

        // Page break guard
        if (rowY > 680) {
          doc.addPage();
          rowY = 56;
        }

        doc.font('Helvetica').fontSize(9.5).fillColor('#6E655D').text(String(idx + 1), 56, rowY, { width: 24 });
        doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#1E1B18').text(item.product_name || 'Lughmani Fragrance', 82, rowY, { width: 210 });
        doc.font('Helvetica').fontSize(9).fillColor('#6E655D').text(item.variant_name || 'Standard', 296, rowY, { width: 65 });
        doc.font('Helvetica').fontSize(9.5).fillColor('#1E1B18').text(String(qty), 364, rowY, { width: 35, align: 'center' });
        doc.font('Helvetica').fontSize(9.5).fillColor('#4A433D').text(`PKR ${unitPrice.toLocaleString()}`, 402, rowY, { width: 70, align: 'right' });
        doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#1E1B18').text(`PKR ${lineTotal.toLocaleString()}`, 474, rowY, { width: 68, align: 'right' });

        rowY += 24;
        doc.moveTo(48, rowY - 6).lineTo(pageWidth - 48, rowY - 6).lineWidth(0.5).stroke('#EFE8DF');
      });

      // ─── TOTALS SUMMARY ───
      let sumY = rowY + 14;
      if (sumY > 680) {
        doc.addPage();
        sumY = 56;
      }

      const drawSummaryRow = (label, value, isGrand = false) => {
        if (isGrand) {
          doc.rect(330, sumY - 4, 217, 28).fill('#1E1B18');
          doc.font('Helvetica-Bold').fontSize(10.5).fillColor('#C9A96E').text(label, 342, sumY + 4, { width: 100 });
          doc.font('Helvetica-Bold').fontSize(11).fillColor('#FBF9F7').text(value, 442, sumY + 4, { width: 95, align: 'right' });
          sumY += 34;
        } else {
          doc.font('Helvetica').fontSize(9.5).fillColor('#6E655D').text(label, 342, sumY, { width: 100 });
          doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#1E1B18').text(value, 442, sumY, { width: 95, align: 'right' });
          sumY += 18;
        }
      };

      drawSummaryRow('Subtotal:', `PKR ${subtotal.toLocaleString()}`);
      drawSummaryRow('Delivery Charges:', deliveryFee === 0 ? 'FREE' : `PKR ${deliveryFee.toLocaleString()}`);
      if (discount > 0) {
        drawSummaryRow('Discount:', `-PKR ${discount.toLocaleString()}`);
      }
      sumY += 4;
      drawSummaryRow('GRAND TOTAL:', `PKR ${total.toLocaleString()}`, true);

      // Notes if any
      if (order.notes) {
        doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#9C784E').text('CUSTOMER NOTE', 48, rowY + 16);
        doc.font('Helvetica').fontSize(9).fillColor('#4A433D').text(order.notes, 48, rowY + 30, { width: 260 });
      }

      // ─── FOOTER ───
      const footerY = doc.page.height - 82;
      doc.moveTo(48, footerY).lineTo(pageWidth - 48, footerY).lineWidth(0.75).stroke('#C9A96E');
      doc.font('Times-Italic').fontSize(10).fillColor('#6E655D').text(
        'Thank you for choosing Lughmani Perfume. Crafted with exceptional ingredients and timeless elegance.',
        48,
        footerY + 12,
        { width: contentWidth, align: 'center' }
      );
      doc.font('Helvetica').fontSize(8).fillColor('#9E958C').text(
        'This is an official computer-generated invoice and requires no signature. For support: 0337 3746373 | Lughmaniperfumes@gmail.com',
        48,
        footerY + 30,
        { width: contentWidth, align: 'center' }
      );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generateInvoicePdfBuffer };

