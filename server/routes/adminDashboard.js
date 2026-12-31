const express = require('express');
const { getPool, sql } = require('../config/db');
const { adminAuthMiddleware } = require('../middleware/auth');
const { getDeliverySettings, updateDeliverySettings, getHeroSlides, saveHeroSlides, getScentFinderSettings, saveScentFinderSettings, getOlfactoryLayers, saveOlfactoryLayers, getHeroButtons, saveHeroButtons, getStoreInfo, saveStoreInfo, getShippingReturnsPolicy, saveShippingReturnsPolicy, DEFAULT_SHIPPING_RETURNS_POLICY, getEditorialBanners, saveEditorialBanners } = require('../services/settingsService');
const { upload, processProductImage } = require('../middleware/upload');

const router = express.Router();
router.use(adminAuthMiddleware);

// GET /api/admin/dashboard - root handler redirects to /stats data
router.get('/', async (req, res) => {
  // Proxy to stats handler
  req.url = '/stats';
  return router.handle(req, res, () => {
    res.redirect('/api/admin/dashboard/stats');
  });
});

// GET /api/admin/dashboard/stats
router.get('/stats', async (req, res) => {
  try {
    const pool = await getPool();

    const [products, orders, customers, revenue, recentOrders, lowStock] = await Promise.all([
      pool.request().query('SELECT COUNT(*) as total FROM Products WHERE status = \'active\''),
      pool.request().query('SELECT COUNT(*) as total FROM Orders'),
      pool.request().query('SELECT COUNT(*) as total FROM Users'),
      pool.request().query('SELECT ISNULL(SUM(total), 0) as total FROM Orders WHERE status != \'cancelled\''),
      pool.request().query(`
        SELECT TOP 10 o.*, u.name as customer_name, u.email as customer_email
        FROM Orders o
        LEFT JOIN Users u ON o.user_id = u.id
        ORDER BY o.created_at DESC
      `),
      pool.request().query(`
        SELECT TOP 5 id, name, stock, image_url FROM Products 
        WHERE stock <= 5 AND status = 'active'
        ORDER BY stock ASC
      `)
    ]);

    // Monthly revenue (last 6 months)
    const monthlyRevenue = await pool.request().query(`
      SELECT 
        YEAR(created_at) as year,
        MONTH(created_at) as month,
        ISNULL(SUM(total), 0) as revenue,
        COUNT(*) as order_count
      FROM Orders
      WHERE created_at >= DATEADD(MONTH, -6, GETDATE())
        AND status != 'cancelled'
      GROUP BY YEAR(created_at), MONTH(created_at)
      ORDER BY year, month
    `);

    // Order status breakdown
    const ordersByStatus = await pool.request().query(`
      SELECT status, COUNT(*) as count FROM Orders GROUP BY status
    `);

    res.json({
      stats: {
        totalProducts: products.recordset[0].total,
        totalOrders: orders.recordset[0].total,
        totalCustomers: customers.recordset[0].total,
        totalRevenue: parseFloat(revenue.recordset[0].total)
      },
      recentOrders: recentOrders.recordset,
      lowStockProducts: lowStock.recordset,
      monthlyRevenue: monthlyRevenue.recordset,
      ordersByStatus: ordersByStatus.recordset
    });
  } catch (err) {
    console.error('Dashboard stats error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/admin/dashboard/shipping-returns
router.get('/shipping-returns', async (req, res) => {
  try {
    const policy = await getShippingReturnsPolicy();
    res.json({ ...policy, defaultContent: DEFAULT_SHIPPING_RETURNS_POLICY });
  } catch (err) {
    console.error('Admin fetch shipping policy error:', err);
    res.status(500).json({ error: 'Failed to load shipping & returns policy.' });
  }
});

// PUT /api/admin/dashboard/shipping-returns
router.put('/shipping-returns', async (req, res) => {
  try {
    const { content } = req.body;
    const saved = await saveShippingReturnsPolicy(content ?? '');
    res.json({ message: 'Shipping & Returns policy saved!', ...saved });
  } catch (err) {
    console.error('Admin save shipping policy error:', err);
    res.status(500).json({ error: 'Failed to save shipping & returns policy.' });
  }
});

// GET /api/admin/dashboard/store-info
router.get('/store-info', async (req, res) => {
  try {
    const info = await getStoreInfo();
    res.json(info);
  } catch (err) {
    console.error('Admin fetch store info error:', err);
    res.status(500).json({ error: 'Failed to load store info.' });
  }
});

// PUT /api/admin/dashboard/store-info
router.put('/store-info', async (req, res) => {
  try {
    const { storeName, currency, contactEmail, phone } = req.body;
    if (!storeName || !storeName.trim()) {
      return res.status(400).json({ error: 'Brand name is required.' });
    }
    const saved = await saveStoreInfo({ storeName, currency, contactEmail, phone });
    res.json({ message: 'Store information saved successfully!', storeInfo: saved });
  } catch (err) {
    console.error('Admin save store info error:', err);
    res.status(500).json({ error: 'Failed to save store info.' });
  }
});

// POST /api/admin/dashboard/test-notification - Send a test email & SMS
const { sendOrderConfirmationNotifications, resetTransporter } = require('../services/notificationService');
const fs = require('fs');
const path = require('path');

router.post('/test-notification', async (req, res) => {
  try {
    const { testEmail, testPhone, testName } = req.body;
    const email = testEmail || req.admin?.email || 'admin@lughmani.com';
    const phone = testPhone || '+923001234567';
    const name = testName || 'Valued Customer';

    const result = await sendOrderConfirmationNotifications({
      orderId: 9999,
      customer: {
        name,
        email,
        phone
      },
      shipping: {
        name,
        address: '123 Luxury Boulevard, Karachi, Pakistan',
        phone
      },
      items: [
        { product_name: 'Royal Oud Noir (Sample Edition)', variant_name: '50ml', quantity: 1, price: 8500 }
      ],
      total: 8500
    });

    res.json({
      message: 'Test notification triggered successfully!',
      recipientEmail: email,
      recipientPhone: phone,
      recipientName: name,
      result
    });
  } catch (err) {
    console.error('Test notification error:', err);
    res.status(500).json({ error: err.message || 'Failed to send test notification.' });
  }
});

// GET /api/admin/dashboard/email-settings - Get current email config
router.get('/email-settings', (req, res) => {
  res.json({
    smtp_user: process.env.SMTP_USER || '',
    smtp_host: process.env.SMTP_HOST || 'smtp.gmail.com',
    smtp_port: process.env.SMTP_PORT || '587',
    email_from: process.env.EMAIL_FROM || '"Lughmani Perfumes" <orders@lughmaniperfumes.com>',
    isConfigured: !!(process.env.SMTP_USER && process.env.SMTP_PASS)
  });
});

// POST /api/admin/dashboard/email-settings - Save email configuration
router.post('/email-settings', (req, res) => {
  try {
    const { smtp_user, smtp_pass, smtp_host, smtp_port, email_from } = req.body;
    const cleanPass = smtp_pass ? String(smtp_pass).replace(/\s+/g, '') : '';

    if (smtp_user) process.env.SMTP_USER = smtp_user.trim();
    if (cleanPass) process.env.SMTP_PASS = cleanPass;
    if (smtp_host) process.env.SMTP_HOST = smtp_host.trim();
    if (smtp_port) process.env.SMTP_PORT = String(smtp_port).trim();
    if (email_from) process.env.EMAIL_FROM = email_from;

    resetTransporter();

    // Persist to .env
    const envPath = path.join(__dirname, '../../.env');
    if (fs.existsSync(envPath)) {
      let content = fs.readFileSync(envPath, 'utf8');
      const setEnvVar = (key, val) => {
        const regex = new RegExp(`^#?\\s*${key}=.*$`, 'm');
        if (regex.test(content)) {
          content = content.replace(regex, `${key}=${val}`);
        } else {
          content += `\n${key}=${val}`;
        }
      };

      if (smtp_user) setEnvVar('SMTP_USER', smtp_user.trim());
      if (cleanPass) setEnvVar('SMTP_PASS', cleanPass);
      if (smtp_host) setEnvVar('SMTP_HOST', smtp_host.trim());
      if (smtp_port) setEnvVar('SMTP_PORT', String(smtp_port).trim());
      if (email_from) setEnvVar('EMAIL_FROM', email_from);

      fs.writeFileSync(envPath, content, 'utf8');
    }

    res.json({
      message: 'Email settings saved successfully! Orders will now deliver directly to customer inboxes.',
      isConfigured: !!(process.env.SMTP_USER && process.env.SMTP_PASS)
    });
  } catch (err) {
    console.error('Save email settings error:', err);
    res.status(500).json({ error: 'Failed to save email settings.' });
  }
});

// GET /api/admin/dashboard/delivery-settings - Fetch configured delivery options
router.get('/delivery-settings', async (req, res) => {
  try {
    const settings = await getDeliverySettings();
    res.json(settings);
  } catch (err) {
    console.error('Fetch delivery settings error:', err);
    res.status(500).json({ error: 'Failed to fetch delivery settings.' });
  }
});

// POST /api/admin/dashboard/delivery-settings - Save delivery & discount options
router.post('/delivery-settings', async (req, res) => {
  try {
    const { 
      delivery_fee,
      extra_item_delivery_fee,
      free_delivery_threshold, 
      estimated_delivery_days, 
      delivery_banner_text,
      discount_enabled,
      discount_percentage,
      discount_code,
      discount_title,
      discount_subtitle
    } = req.body;

    const payload = {};

    if (delivery_fee !== undefined) {
      const parsedFee = parseFloat(delivery_fee);
      if (isNaN(parsedFee) || parsedFee < 0) {
        return res.status(400).json({ error: 'Please enter a valid non-negative delivery price.' });
      }
      payload.delivery_fee = parsedFee;
    }

    if (extra_item_delivery_fee !== undefined) {
      const parsedExtra = parseFloat(extra_item_delivery_fee);
      if (isNaN(parsedExtra) || parsedExtra < 0) {
        return res.status(400).json({ error: 'Please enter a valid non-negative extra perfume delivery fee.' });
      }
      payload.extra_item_delivery_fee = parsedExtra;
    }

    if (free_delivery_threshold !== undefined) {
      payload.free_delivery_threshold = Math.max(0, parseFloat(free_delivery_threshold) || 0);
    }
    if (estimated_delivery_days !== undefined) {
      payload.estimated_delivery_days = String(estimated_delivery_days).trim();
    }
    if (delivery_banner_text !== undefined) {
      payload.delivery_banner_text = String(delivery_banner_text).trim();
    }
    if (discount_enabled !== undefined) {
      payload.discount_enabled = discount_enabled === true || discount_enabled === 'true';
    }
    if (discount_percentage !== undefined) {
      payload.discount_percentage = Math.max(0, parseFloat(discount_percentage) || 10);
    }
    if (discount_code !== undefined) {
      payload.discount_code = String(discount_code).trim();
    }
    if (discount_title !== undefined) {
      payload.discount_title = String(discount_title).trim();
    }
    if (discount_subtitle !== undefined) {
      payload.discount_subtitle = String(discount_subtitle).trim();
    }

    const updated = await updateDeliverySettings(payload);

    res.json({
      message: 'Store settings successfully updated and live across the customer storefront!',
      settings: updated
    });
  } catch (err) {
    console.error('Save delivery settings error:', err);
    res.status(500).json({ error: 'Failed to update delivery settings: ' + err.message });
  }
});

// ═══════════════════════════════════════════════════
// HERO SECTION SLIDES MANAGEMENT (Admin Full CRUD)
// ═══════════════════════════════════════════════════

// GET /api/admin/dashboard/hero-slides
router.get('/hero-slides', async (req, res) => {
  try {
    const slides = await getHeroSlides();
    res.json(slides);
  } catch (err) {
    console.error('Fetch admin hero slides error:', err);
    res.status(500).json({ error: 'Failed to fetch hero slides.' });
  }
});

// POST /api/admin/dashboard/hero-slides - Add a new hero slide (file upload or image_url)
router.post('/hero-slides', upload.single('image'), processProductImage, async (req, res) => {
  try {
    let imageUrl = (req.body.image_url || '').trim();
    if (req.file && req.file.url) {
      imageUrl = req.file.url;
    }

    if (!imageUrl) {
      return res.status(400).json({ error: 'Please upload an image file or provide an image URL.' });
    }

    const slides = await getHeroSlides();
    const newSlide = {
      id: 'slide-' + Date.now(),
      image_url: imageUrl,
      title: (req.body.title || 'LUGHMANI PERFUME').trim(),
      subtitle: (req.body.subtitle || 'Handcrafted Luxury Fragrances').trim(),
      cta_text: (req.body.cta_text || 'Explore Collection').trim(),
      cta_link: (req.body.cta_link || '/products').trim()
    };

    const updated = await saveHeroSlides([...slides, newSlide]);
    res.status(201).json({
      message: 'Hero slide added successfully!',
      slide: newSlide,
      slides: updated
    });
  } catch (err) {
    console.error('Add hero slide error:', err);
    res.status(500).json({ error: 'Failed to add hero slide: ' + err.message });
  }
});

// PUT /api/admin/dashboard/hero-slides/:id - Update/replace an existing hero slide
router.put('/hero-slides/:id', upload.single('image'), processProductImage, async (req, res) => {
  try {
    const { id } = req.params;
    const slides = await getHeroSlides();
    const index = slides.findIndex((s) => s.id === id);

    if (index === -1) {
      return res.status(404).json({ error: 'Hero slide not found.' });
    }

    let imageUrl = (req.body.image_url || '').trim();
    if (req.file && req.file.url) {
      imageUrl = req.file.url;
    }

    const existing = slides[index];
    const updatedSlide = {
      ...existing,
      image_url: imageUrl || existing.image_url,
      title: req.body.title !== undefined ? req.body.title.trim() : existing.title,
      subtitle: req.body.subtitle !== undefined ? req.body.subtitle.trim() : existing.subtitle,
      cta_text: req.body.cta_text !== undefined ? req.body.cta_text.trim() : existing.cta_text,
      cta_link: req.body.cta_link !== undefined ? req.body.cta_link.trim() : existing.cta_link
    };

    const nextSlides = [...slides];
    nextSlides[index] = updatedSlide;
    const saved = await saveHeroSlides(nextSlides);

    res.json({
      message: 'Hero slide updated successfully!',
      slide: updatedSlide,
      slides: saved
    });
  } catch (err) {
    console.error('Update hero slide error:', err);
    res.status(500).json({ error: 'Failed to update hero slide: ' + err.message });
  }
});

// DELETE /api/admin/dashboard/hero-slides/:id - Delete a hero slide
router.delete('/hero-slides/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const slides = await getHeroSlides();
    const filtered = slides.filter((s) => s.id !== id);

    if (filtered.length === slides.length) {
      return res.status(404).json({ error: 'Hero slide not found.' });
    }

    const saved = await saveHeroSlides(filtered);
    res.json({
      message: 'Hero slide deleted successfully!',
      slides: saved
    });
  } catch (err) {
    console.error('Delete hero slide error:', err);
    res.status(500).json({ error: 'Failed to delete hero slide: ' + err.message });
  }
});

// ═══════════════════════════════════════════════════
// EDITORIAL CATEGORY BANNERS MANAGEMENT (Admin Full CRUD)
// ═══════════════════════════════════════════════════

// GET /api/admin/dashboard/editorial-banners
router.get('/editorial-banners', async (req, res) => {
  try {
    const banners = await getEditorialBanners();
    res.json(banners);
  } catch (err) {
    console.error('Fetch admin editorial banners error:', err);
    res.status(500).json({ error: 'Failed to fetch editorial banners.' });
  }
});

// POST /api/admin/dashboard/editorial-banners - Add a new editorial banner card
router.post('/editorial-banners', upload.single('image'), processProductImage, async (req, res) => {
  try {
    let imageUrl = (req.body.image_url || '').trim();
    if (req.file && req.file.url) {
      imageUrl = req.file.url;
    }

    if (!imageUrl) {
      return res.status(400).json({ error: 'Please upload an image file or provide an image URL.' });
    }

    const banners = await getEditorialBanners();
    const newBanner = {
      id: 'banner-' + Date.now(),
      kicker: (req.body.kicker || 'SIGNATURE COLLECTION').trim(),
      title: (req.body.title || 'New Collection').trim(),
      link_text: (req.body.link_text || 'Shop Collection →').trim(),
      link: (req.body.link || '/products').trim(),
      image_url: imageUrl
    };

    const updated = await saveEditorialBanners([...banners, newBanner]);
    res.status(201).json({
      message: 'Editorial banner added successfully!',
      banner: newBanner,
      banners: updated
    });
  } catch (err) {
    console.error('Add editorial banner error:', err);
    res.status(500).json({ error: 'Failed to add editorial banner: ' + err.message });
  }
});

// PUT /api/admin/dashboard/editorial-banners/:id - Update an existing editorial banner card
router.put('/editorial-banners/:id', upload.single('image'), processProductImage, async (req, res) => {
  try {
    const { id } = req.params;
    const banners = await getEditorialBanners();
    const index = banners.findIndex((b) => b.id === id);

    if (index === -1) {
      return res.status(404).json({ error: 'Editorial banner not found.' });
    }

    let imageUrl = (req.body.image_url || '').trim();
    if (req.file && req.file.url) {
      imageUrl = req.file.url;
    }

    const existing = banners[index];
    const updatedBanner = {
      ...existing,
      image_url: imageUrl || existing.image_url,
      kicker: req.body.kicker !== undefined ? req.body.kicker.trim() : existing.kicker,
      title: req.body.title !== undefined ? req.body.title.trim() : existing.title,
      link_text: req.body.link_text !== undefined ? req.body.link_text.trim() : existing.link_text,
      link: req.body.link !== undefined ? req.body.link.trim() : existing.link
    };

    const nextBanners = [...banners];
    nextBanners[index] = updatedBanner;
    const saved = await saveEditorialBanners(nextBanners);

    res.json({
      message: 'Editorial banner updated successfully!',
      banner: updatedBanner,
      banners: saved
    });
  } catch (err) {
    console.error('Update editorial banner error:', err);
    res.status(500).json({ error: 'Failed to update editorial banner: ' + err.message });
  }
});

// DELETE /api/admin/dashboard/editorial-banners/:id - Delete an editorial banner card
router.delete('/editorial-banners/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const banners = await getEditorialBanners();
    const filtered = banners.filter((b) => b.id !== id);

    if (filtered.length === banners.length) {
      return res.status(404).json({ error: 'Editorial banner not found.' });
    }

    const saved = await saveEditorialBanners(filtered);
    res.json({
      message: 'Editorial banner deleted successfully!',
      banners: saved
    });
  } catch (err) {
    console.error('Delete editorial banner error:', err);
    res.status(500).json({ error: 'Failed to delete editorial banner: ' + err.message });
  }
});

// ═══════════════════════════════════════════════════
// SCENT FINDER SECTION MANAGEMENT ("Find Your Signature Scent")
// ═══════════════════════════════════════════════════

// GET /api/admin/dashboard/scent-finder
router.get('/scent-finder', async (req, res) => {
  try {
    const config = await getScentFinderSettings();
    res.json(config);
  } catch (err) {
    console.error('Fetch admin scent finder error:', err);
    res.status(500).json({ error: 'Failed to fetch scent finder settings.' });
  }
});

// POST /api/admin/dashboard/scent-finder
router.post('/scent-finder', async (req, res) => {
  try {
    const updated = await saveScentFinderSettings(req.body || {});
    res.json({
      message: 'Signature Scent Finder section updated and live on storefront!',
      settings: updated
    });
  } catch (err) {
    console.error('Save admin scent finder error:', err);
    res.status(500).json({ error: 'Failed to save scent finder settings: ' + err.message });
  }
});

// ═══════════════════════════════════════════════════
// OLFACTORY ARCHITECTURE LAYERS (Full Admin CRUD)
// ═══════════════════════════════════════════════════

// GET /api/admin/dashboard/olfactory-layers
router.get('/olfactory-layers', async (req, res) => {
  try {
    const config = await getOlfactoryLayers();
    res.json(config);
  } catch (err) {
    console.error('Fetch admin olfactory layers error:', err);
    res.status(500).json({ error: 'Failed to fetch olfactory layers.' });
  }
});

// PUT /api/admin/dashboard/olfactory-layers - Update section visibility, kicker, title
router.put('/olfactory-layers', async (req, res) => {
  try {
    const { enabled, kicker, title } = req.body || {};
    const current = await getOlfactoryLayers();
    const updated = await saveOlfactoryLayers({
      ...current,
      enabled: enabled !== undefined ? Boolean(enabled) : current.enabled,
      kicker: kicker !== undefined ? String(kicker).trim() : current.kicker,
      title: title !== undefined ? String(title).trim() : current.title
    });
    res.json({
      message: 'Olfactory Architecture section header updated!',
      settings: updated
    });
  } catch (err) {
    console.error('Update olfactory section error:', err);
    res.status(500).json({ error: 'Failed to update section: ' + err.message });
  }
});

// POST /api/admin/dashboard/olfactory-layers/cards - Create a new layer card
router.post('/olfactory-layers/cards', async (req, res) => {
  try {
    const { step, title, description, featured } = req.body || {};
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Layer card title is required.' });
    }
    const current = await getOlfactoryLayers();
    const newCard = {
      id: 'layer-' + Date.now(),
      step: (step || 'NOTE LAYER').trim(),
      title: String(title).trim(),
      description: (description || '').trim(),
      featured: Boolean(featured)
    };
    const updated = await saveOlfactoryLayers({
      ...current,
      cards: [...(current.cards || []), newCard]
    });
    res.status(201).json({
      message: 'Olfactory layer card created!',
      card: newCard,
      settings: updated
    });
  } catch (err) {
    console.error('Create olfactory card error:', err);
    res.status(500).json({ error: 'Failed to create layer card: ' + err.message });
  }
});

// PUT /api/admin/dashboard/olfactory-layers/cards/:id - Update an existing layer card
router.put('/olfactory-layers/cards/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { step, title, description, featured } = req.body || {};
    const current = await getOlfactoryLayers();
    const idx = (current.cards || []).findIndex((c) => c.id === id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Layer card not found.' });
    }
    const existing = current.cards[idx];
    const nextCard = {
      ...existing,
      step: step !== undefined ? String(step).trim() : existing.step,
      title: title !== undefined ? String(title).trim() : existing.title,
      description: description !== undefined ? String(description).trim() : existing.description,
      featured: featured !== undefined ? Boolean(featured) : existing.featured
    };
    const nextCards = [...current.cards];
    nextCards[idx] = nextCard;
    const updated = await saveOlfactoryLayers({ ...current, cards: nextCards });
    res.json({
      message: 'Olfactory layer card updated!',
      card: nextCard,
      settings: updated
    });
  } catch (err) {
    console.error('Update olfactory card error:', err);
    res.status(500).json({ error: 'Failed to update layer card: ' + err.message });
  }
});

// DELETE /api/admin/dashboard/olfactory-layers/cards/:id - Delete a layer card
router.delete('/olfactory-layers/cards/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const current = await getOlfactoryLayers();
    const filtered = (current.cards || []).filter((c) => c.id !== id);
    if (filtered.length === (current.cards || []).length) {
      return res.status(404).json({ error: 'Layer card not found.' });
    }
    const updated = await saveOlfactoryLayers({ ...current, cards: filtered });
    res.json({
      message: 'Olfactory layer card deleted!',
      settings: updated
    });
  } catch (err) {
    console.error('Delete olfactory card error:', err);
    res.status(500).json({ error: 'Failed to delete layer card: ' + err.message });
  }
});

// ═══════════════════════════════════════════════════
// HERO SECTION BUTTONS MANAGEMENT (Full Admin CRUD)
// ═══════════════════════════════════════════════════

// GET /api/admin/dashboard/hero-buttons
router.get('/hero-buttons', async (req, res) => {
  try {
    const buttons = await getHeroButtons();
    res.json(buttons);
  } catch (err) {
    console.error('Fetch admin hero buttons error:', err);
    res.status(500).json({ error: 'Failed to fetch hero buttons.' });
  }
});

// POST /api/admin/dashboard/hero-buttons - Create a new hero button
router.post('/hero-buttons', async (req, res) => {
  try {
    const { label, link, style } = req.body || {};
    if (!label || !String(label).trim()) {
      return res.status(400).json({ error: 'Button label text is required.' });
    }
    const buttons = await getHeroButtons();
    const newBtn = {
      id: 'hero-btn-' + Date.now(),
      label: String(label).trim(),
      link: (link || '/products').trim(),
      style: style === 'glass' ? 'glass' : 'solid'
    };
    const saved = await saveHeroButtons([...buttons, newBtn]);
    res.status(201).json({
      message: 'Hero button created!',
      button: newBtn,
      buttons: saved
    });
  } catch (err) {
    console.error('Create hero button error:', err);
    res.status(500).json({ error: 'Failed to create hero button: ' + err.message });
  }
});

// PUT /api/admin/dashboard/hero-buttons/:id - Update an existing hero button
router.put('/hero-buttons/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { label, link, style } = req.body || {};
    const buttons = await getHeroButtons();
    const idx = buttons.findIndex((b) => b.id === id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Hero button not found.' });
    }
    const existing = buttons[idx];
    const updatedBtn = {
      ...existing,
      label: label !== undefined ? String(label).trim() : existing.label,
      link: link !== undefined ? String(link).trim() : existing.link,
      style: style === 'glass' || style === 'solid' ? style : existing.style
    };
    const next = [...buttons];
    next[idx] = updatedBtn;
    const saved = await saveHeroButtons(next);
    res.json({
      message: 'Hero button updated!',
      button: updatedBtn,
      buttons: saved
    });
  } catch (err) {
    console.error('Update hero button error:', err);
    res.status(500).json({ error: 'Failed to update hero button: ' + err.message });
  }
});

// DELETE /api/admin/dashboard/hero-buttons/:id - Delete a hero button
router.delete('/hero-buttons/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const buttons = await getHeroButtons();
    const filtered = buttons.filter((b) => b.id !== id);
    if (filtered.length === buttons.length) {
      return res.status(404).json({ error: 'Hero button not found.' });
    }
    const saved = await saveHeroButtons(filtered);
    res.json({
      message: 'Hero button deleted!',
      buttons: saved
    });
  } catch (err) {
    console.error('Delete hero button error:', err);
    res.status(500).json({ error: 'Failed to delete hero button: ' + err.message });
  }
});

module.exports = router;
