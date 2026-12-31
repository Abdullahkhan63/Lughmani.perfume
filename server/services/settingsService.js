const { getPool, sql } = require('../config/db');

// In-memory fallback / cache
let cachedDeliverySettings = {
  delivery_fee: 250,
  extra_item_delivery_fee: 100,
  free_delivery_threshold: 0,
  estimated_delivery_days: '2-4 Business Days',
  delivery_banner_text: 'Cash on Delivery (COD) Nationwide Across Pakistan',
  // Discount & Coupon settings (Disabled by default unless admin enables)
  discount_enabled: false,
  discount_percentage: 10,
  discount_code: 'LUGHMANI10',
  discount_title: 'Enjoy 10% Off Your First Bottle',
  discount_subtitle: 'Join the Lughmani Fragrance Circle for exclusive offers.'
};

/**
 * Calculate delivery fee based on total perfume quantity:
 * 1st perfume = delivery_fee (default 250)
 * Each additional perfume = +extra_item_delivery_fee (default 100)
 */
function calculateDeliveryFee(totalQuantity, subtotal, settings) {
  const qty = Math.max(0, parseInt(totalQuantity) || 0);
  if (qty === 0) return 0;

  const baseFee = parseFloat(settings?.delivery_fee ?? 250) || 0;
  const extraFee = parseFloat(settings?.extra_item_delivery_fee ?? 100) || 0;
  const freeThreshold = parseFloat(settings?.free_delivery_threshold ?? 0) || 0;

  if (freeThreshold > 0 && subtotal >= freeThreshold) {
    return 0;
  }

  return baseFee + Math.max(0, qty - 1) * extraFee;
}

let tableEnsured = false;

async function ensureSettingsTable(pool) {
  if (tableEnsured) return;
  try {
    if (pool.isNeon) {
      await pool.rawPool.query(`
        CREATE TABLE IF NOT EXISTS Settings (
          key VARCHAR(100) PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);
    } else {
      await pool.request().query(`
        IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='Settings' AND xtype='U')
        CREATE TABLE Settings (
          [key] NVARCHAR(100) PRIMARY KEY,
          [value] NVARCHAR(MAX) NOT NULL,
          updated_at DATETIME DEFAULT GETDATE()
        );
      `);
    }
    tableEnsured = true;
  } catch (err) {
    console.warn('⚠️ Could not ensure Settings table:', err.message);
  }
}

async function getDeliverySettings() {
  try {
    const pool = await getPool();
    await ensureSettingsTable(pool);

    const keys = [
      'delivery_fee', 'extra_item_delivery_fee', 'free_delivery_threshold', 'estimated_delivery_days', 'delivery_banner_text',
      'discount_enabled', 'discount_percentage', 'discount_code', 'discount_title', 'discount_subtitle'
    ];
    
    let rows = [];
    if (pool.isNeon) {
      const res = await pool.rawPool.query(
        "SELECT key, value FROM Settings WHERE key = ANY($1)",
        [keys]
      );
      rows = res.rows;
    } else {
      const res = await pool.request().query("SELECT [key], [value] FROM Settings");
      rows = res.recordset.map(r => ({ key: r.key, value: r.value }));
    }

    if (rows && rows.length > 0) {
      const map = {};
      rows.forEach(r => { map[r.key] = r.value; });
      cachedDeliverySettings = {
        delivery_fee: map['delivery_fee'] !== undefined ? parseFloat(map['delivery_fee']) : cachedDeliverySettings.delivery_fee,
        extra_item_delivery_fee: map['extra_item_delivery_fee'] !== undefined ? parseFloat(map['extra_item_delivery_fee']) : cachedDeliverySettings.extra_item_delivery_fee,
        free_delivery_threshold: map['free_delivery_threshold'] !== undefined ? parseFloat(map['free_delivery_threshold']) : cachedDeliverySettings.free_delivery_threshold,
        estimated_delivery_days: map['estimated_delivery_days'] || cachedDeliverySettings.estimated_delivery_days,
        delivery_banner_text: map['delivery_banner_text'] || cachedDeliverySettings.delivery_banner_text,
        discount_enabled: map['discount_enabled'] === 'true' || map['discount_enabled'] === true,
        discount_percentage: map['discount_percentage'] !== undefined ? parseFloat(map['discount_percentage']) : 10,
        discount_code: map['discount_code'] || 'LUGHMANI10',
        discount_title: map['discount_title'] || 'Enjoy 10% Off Your First Bottle',
        discount_subtitle: map['discount_subtitle'] || 'Join the Lughmani Fragrance Circle for exclusive offers.'
      };
    }
  } catch (err) {
    console.error('Error reading settings from DB (using cache):', err.message);
  }
  return cachedDeliverySettings;
}

async function updateDeliverySettings(newSettings) {
  const pool = await getPool();
  await ensureSettingsTable(pool);

  const entries = [
    { key: 'delivery_fee', val: String(newSettings.delivery_fee !== undefined ? newSettings.delivery_fee : cachedDeliverySettings.delivery_fee) },
    { key: 'extra_item_delivery_fee', val: String(newSettings.extra_item_delivery_fee !== undefined ? newSettings.extra_item_delivery_fee : cachedDeliverySettings.extra_item_delivery_fee) },
    { key: 'free_delivery_threshold', val: String(newSettings.free_delivery_threshold !== undefined ? newSettings.free_delivery_threshold : cachedDeliverySettings.free_delivery_threshold) },
    { key: 'estimated_delivery_days', val: String(newSettings.estimated_delivery_days || cachedDeliverySettings.estimated_delivery_days) },
    { key: 'delivery_banner_text', val: String(newSettings.delivery_banner_text || cachedDeliverySettings.delivery_banner_text) }
  ];

  if (newSettings.discount_enabled !== undefined) {
    entries.push({ key: 'discount_enabled', val: String(newSettings.discount_enabled === true || newSettings.discount_enabled === 'true') });
  }
  if (newSettings.discount_percentage !== undefined) {
    entries.push({ key: 'discount_percentage', val: String(newSettings.discount_percentage) });
  }
  if (newSettings.discount_code !== undefined) {
    entries.push({ key: 'discount_code', val: String(newSettings.discount_code).trim() });
  }
  if (newSettings.discount_title !== undefined) {
    entries.push({ key: 'discount_title', val: String(newSettings.discount_title).trim() });
  }
  if (newSettings.discount_subtitle !== undefined) {
    entries.push({ key: 'discount_subtitle', val: String(newSettings.discount_subtitle).trim() });
  }

  for (const item of entries) {
    if (pool.isNeon) {
      await pool.rawPool.query(`
        INSERT INTO Settings (key, value, updated_at)
        VALUES ($1, $2, CURRENT_TIMESTAMP)
        ON CONFLICT (key) DO UPDATE 
        SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP
      `, [item.key, item.val]);
    } else {
      await pool.request()
        .input('key', sql.NVarChar, item.key)
        .input('val', sql.NVarChar, item.val)
        .query(`
          IF EXISTS (SELECT 1 FROM Settings WHERE [key] = @key)
            UPDATE Settings SET [value] = @val, updated_at = GETDATE() WHERE [key] = @key
          ELSE
            INSERT INTO Settings ([key], [value]) VALUES (@key, @val)
        `);
    }
  }

  // Update memory cache
  cachedDeliverySettings = {
    ...cachedDeliverySettings,
    delivery_fee: newSettings.delivery_fee !== undefined ? parseFloat(newSettings.delivery_fee) : cachedDeliverySettings.delivery_fee,
    extra_item_delivery_fee: newSettings.extra_item_delivery_fee !== undefined ? parseFloat(newSettings.extra_item_delivery_fee) : cachedDeliverySettings.extra_item_delivery_fee,
    free_delivery_threshold: newSettings.free_delivery_threshold !== undefined ? parseFloat(newSettings.free_delivery_threshold) : cachedDeliverySettings.free_delivery_threshold,
    estimated_delivery_days: newSettings.estimated_delivery_days || cachedDeliverySettings.estimated_delivery_days,
    delivery_banner_text: newSettings.delivery_banner_text || cachedDeliverySettings.delivery_banner_text,
    discount_enabled: newSettings.discount_enabled !== undefined ? (newSettings.discount_enabled === true || newSettings.discount_enabled === 'true') : cachedDeliverySettings.discount_enabled,
    discount_percentage: newSettings.discount_percentage !== undefined ? parseFloat(newSettings.discount_percentage) : cachedDeliverySettings.discount_percentage,
    discount_code: newSettings.discount_code || cachedDeliverySettings.discount_code,
    discount_title: newSettings.discount_title || cachedDeliverySettings.discount_title,
    discount_subtitle: newSettings.discount_subtitle || cachedDeliverySettings.discount_subtitle
  };

  return cachedDeliverySettings;
}

// Default 5 luxury Rosin-style Hero Slides (Admin can add, edit, replace, or delete)
const DEFAULT_HERO_SLIDES = [
  {
    id: 'slide-1',
    image_url: '/hero-perfume.jpg',
    title: 'LUGHMANI PERFUME',
    subtitle: 'The Signature Extrait Collection',
    cta_text: 'Explore Collection',
    cta_link: '/products'
  },
  {
    id: 'slide-2',
    image_url: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=1920&q=85',
    title: 'LUGHMANI PERFUME',
    subtitle: 'Warm Amber, Saffron & Noble Oud',
    cta_text: 'Shop Woody & Oud',
    cta_link: '/products'
  },
  {
    id: 'slide-3',
    image_url: 'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=1920&q=85',
    title: 'LUGHMANI PERFUME',
    subtitle: 'Luminous Botanicals & Damask Rose',
    cta_text: 'Discover Florals',
    cta_link: '/products'
  },
  {
    id: 'slide-4',
    image_url: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=1920&q=85',
    title: 'LUGHMANI PERFUME',
    subtitle: 'Midnight Velvet, Musk & Leather',
    cta_text: 'Explore Evening Scents',
    cta_link: '/products'
  },
  {
    id: 'slide-5',
    image_url: 'https://images.unsplash.com/photo-1615634260167-c8cdede054de?auto=format&fit=crop&w=1920&q=85',
    title: 'LUGHMANI PERFUME',
    subtitle: 'Handcrafted Extrait de Parfum',
    cta_text: 'Our Story',
    cta_link: '/about'
  }
];

let cachedHeroSlides = [...DEFAULT_HERO_SLIDES];

async function getHeroSlides() {
  try {
    const pool = await getPool();
    await ensureSettingsTable(pool);
    let raw = null;
    if (pool.isNeon) {
      const res = await pool.rawPool.query("SELECT value FROM Settings WHERE key = 'hero_slides'");
      if (res.rows && res.rows.length > 0) raw = res.rows[0].value;
    } else {
      const res = await pool.request().query("SELECT [value] FROM Settings WHERE [key] = 'hero_slides'");
      if (res.recordset && res.recordset.length > 0) raw = res.recordset[0].value;
    }
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        cachedHeroSlides = parsed;
      }
    }
  } catch (err) {
    console.error('Error reading hero_slides from DB (using cache):', err.message);
  }
  return cachedHeroSlides;
}

async function saveHeroSlides(slides) {
  const pool = await getPool();
  await ensureSettingsTable(pool);
  const val = JSON.stringify(slides);

  if (pool.isNeon) {
    await pool.rawPool.query(`
      INSERT INTO Settings (key, value, updated_at)
      VALUES ('hero_slides', $1, CURRENT_TIMESTAMP)
      ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP
    `, [val]);
  } else {
    await pool.request()
      .input('val', sql.NVarChar, val)
      .query(`
        IF EXISTS (SELECT 1 FROM Settings WHERE [key] = 'hero_slides')
          UPDATE Settings SET [value] = @val, updated_at = GETDATE() WHERE [key] = 'hero_slides'
        ELSE
          INSERT INTO Settings ([key], [value]) VALUES ('hero_slides', @val)
      `);
  }

  cachedHeroSlides = slides;
  return cachedHeroSlides;
}

// Default "Find Your Signature Scent" section settings (Admin-editable)
const DEFAULT_SCENT_FINDER = {
  enabled: true,
  kicker: 'PERSONALIZED CONSULTATION',
  title: 'Find Your Signature Scent',
  subtitle: 'Select your preference and olfactory mood for a curated recommendation from our atelier.',
  q1_label: '01. COLLECTION PROFILE',
  q1_options: [
    { id: 'men', label: 'Gentlemen' },
    { id: 'women', label: 'Ladies' },
    { id: 'unisex', label: 'Unisex' }
  ],
  q2_label: '02. OLFACTORY FAMILY',
  q2_options: [
    { id: 'amber', label: 'Warm Amber & Saffron' },
    { id: 'musk', label: 'Deep Musk & Leather' },
    { id: 'floral', label: 'Dewy Rose & Jasmine' }
  ],
  result_kicker: 'CURATED FOR YOU',
  default_product_id: ''
};

let cachedScentFinder = { ...DEFAULT_SCENT_FINDER };

async function getScentFinderSettings() {
  try {
    const pool = await getPool();
    await ensureSettingsTable(pool);
    let raw = null;
    if (pool.isNeon) {
      const res = await pool.rawPool.query("SELECT value FROM Settings WHERE key = 'scent_finder_settings'");
      if (res.rows && res.rows.length > 0) raw = res.rows[0].value;
    } else {
      const res = await pool.request().query("SELECT [value] FROM Settings WHERE [key] = 'scent_finder_settings'");
      if (res.recordset && res.recordset.length > 0) raw = res.recordset[0].value;
    }
    if (raw) {
      const parsed = JSON.parse(raw);
      cachedScentFinder = { ...DEFAULT_SCENT_FINDER, ...parsed };
    }
  } catch (err) {
    console.error('Error reading scent_finder_settings from DB (using cache):', err.message);
  }
  return cachedScentFinder;
}

async function saveScentFinderSettings(newConfig) {
  const pool = await getPool();
  await ensureSettingsTable(pool);
  const merged = { ...DEFAULT_SCENT_FINDER, ...cachedScentFinder, ...newConfig };
  const val = JSON.stringify(merged);

  if (pool.isNeon) {
    await pool.rawPool.query(`
      INSERT INTO Settings (key, value, updated_at)
      VALUES ('scent_finder_settings', $1, CURRENT_TIMESTAMP)
      ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP
    `, [val]);
  } else {
    await pool.request()
      .input('val', sql.NVarChar, val)
      .query(`
        IF EXISTS (SELECT 1 FROM Settings WHERE [key] = 'scent_finder_settings')
          UPDATE Settings SET [value] = @val, updated_at = GETDATE() WHERE [key] = 'scent_finder_settings'
        ELSE
          INSERT INTO Settings ([key], [value]) VALUES ('scent_finder_settings', @val)
      `);
  }

  cachedScentFinder = merged;
  return cachedScentFinder;
}

// Default "The Olfactory Architecture" section settings (Full Admin CRUD)
const DEFAULT_OLFACTORY_LAYERS = {
  enabled: true,
  kicker: 'THE OLFACTORY ARCHITECTURE',
  title: 'Crafted in Three Harmonious Layers',
  cards: [
    {
      id: 'layer-1',
      step: 'TOP NOTES • 0–30 MIN',
      title: 'Calabrian Bergamot & Saffron',
      description: 'A radiant, luminous opening of hand-harvested citrus zest kissed with warm Kashmiri saffron threads.',
      featured: false
    },
    {
      id: 'layer-2',
      step: 'HEART NOTES • 1–6 HRS',
      title: 'Damask Rose & White Jasmine',
      description: 'Velvety floral opulence at the soul of every bottle, balancing sensual warmth with crisp botanical clarity.',
      featured: true
    },
    {
      id: 'layer-3',
      step: 'BASE NOTES • 6–16 HRS',
      title: 'Cambodian Oud & Smoked Amber',
      description: 'Deep resinous woods, golden ambergris, and creamy sandalwood that linger effortlessly on skin and silk.',
      featured: false
    }
  ]
};

let cachedOlfactoryLayers = {
  ...DEFAULT_OLFACTORY_LAYERS,
  cards: [...DEFAULT_OLFACTORY_LAYERS.cards]
};

async function getOlfactoryLayers() {
  try {
    const pool = await getPool();
    await ensureSettingsTable(pool);
    let raw = null;
    if (pool.isNeon) {
      const res = await pool.rawPool.query("SELECT value FROM Settings WHERE key = 'olfactory_layers_settings'");
      if (res.rows && res.rows.length > 0) raw = res.rows[0].value;
    } else {
      const res = await pool.request().query("SELECT [value] FROM Settings WHERE [key] = 'olfactory_layers_settings'");
      if (res.recordset && res.recordset.length > 0) raw = res.recordset[0].value;
    }
    if (raw) {
      const parsed = JSON.parse(raw);
      cachedOlfactoryLayers = {
        ...DEFAULT_OLFACTORY_LAYERS,
        ...parsed,
        cards: Array.isArray(parsed.cards) ? parsed.cards : DEFAULT_OLFACTORY_LAYERS.cards
      };
    }
  } catch (err) {
    console.error('Error reading olfactory_layers_settings from DB (using cache):', err.message);
  }
  return cachedOlfactoryLayers;
}

async function saveOlfactoryLayers(newConfig) {
  const pool = await getPool();
  await ensureSettingsTable(pool);
  const merged = {
    ...DEFAULT_OLFACTORY_LAYERS,
    ...cachedOlfactoryLayers,
    ...newConfig,
    cards: Array.isArray(newConfig.cards) ? newConfig.cards : cachedOlfactoryLayers.cards
  };
  const val = JSON.stringify(merged);

  if (pool.isNeon) {
    await pool.rawPool.query(`
      INSERT INTO Settings (key, value, updated_at)
      VALUES ('olfactory_layers_settings', $1, CURRENT_TIMESTAMP)
      ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP
    `, [val]);
  } else {
    await pool.request()
      .input('val', sql.NVarChar, val)
      .query(`
        IF EXISTS (SELECT 1 FROM Settings WHERE [key] = 'olfactory_layers_settings')
          UPDATE Settings SET [value] = @val, updated_at = GETDATE() WHERE [key] = 'olfactory_layers_settings'
        ELSE
          INSERT INTO Settings ([key], [value]) VALUES ('olfactory_layers_settings', @val)
      `);
  }

  cachedOlfactoryLayers = merged;
  return cachedOlfactoryLayers;
}

// Default Hero Section CTA Buttons (Full Admin CRUD)
const DEFAULT_HERO_BUTTONS = [
  { id: 'hero-btn-1', label: 'Explore Collection', link: '/products', style: 'solid' },
  { id: 'hero-btn-2', label: 'Our Story', link: '/about', style: 'glass' }
];

let cachedHeroButtons = [...DEFAULT_HERO_BUTTONS];

async function getHeroButtons() {
  try {
    const pool = await getPool();
    await ensureSettingsTable(pool);
    let raw = null;
    if (pool.isNeon) {
      const res = await pool.rawPool.query("SELECT value FROM Settings WHERE key = 'hero_buttons'");
      if (res.rows && res.rows.length > 0) raw = res.rows[0].value;
    } else {
      const res = await pool.request().query("SELECT [value] FROM Settings WHERE [key] = 'hero_buttons'");
      if (res.recordset && res.recordset.length > 0) raw = res.recordset[0].value;
    }
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        cachedHeroButtons = parsed;
      }
    }
  } catch (err) {
    console.error('Error reading hero_buttons from DB (using cache):', err.message);
  }
  return cachedHeroButtons;
}

async function saveHeroButtons(buttons) {
  const pool = await getPool();
  await ensureSettingsTable(pool);
  const val = JSON.stringify(buttons);

  if (pool.isNeon) {
    await pool.rawPool.query(`
      INSERT INTO Settings (key, value, updated_at)
      VALUES ('hero_buttons', $1, CURRENT_TIMESTAMP)
      ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP
    `, [val]);
  } else {
    await pool.request()
      .input('val', sql.NVarChar, val)
      .query(`
        IF EXISTS (SELECT 1 FROM Settings WHERE [key] = 'hero_buttons')
          UPDATE Settings SET [value] = @val, updated_at = GETDATE() WHERE [key] = 'hero_buttons'
        ELSE
          INSERT INTO Settings ([key], [value]) VALUES ('hero_buttons', @val)
      `);
  }

  cachedHeroButtons = buttons;
  return cachedHeroButtons;
}

// ─── STORE INFORMATION SETTINGS (Brand Name, Currency, Contact Email, Support Phone) ───
const DEFAULT_STORE_INFO = {
  storeName: 'Lughmani Perfume',
  currency: 'PKR (Rs.)',
  contactEmail: 'Lughmaniperfumes@gmail.com',
  phone: '0337 3746373'
};

let cachedStoreInfo = { ...DEFAULT_STORE_INFO };

async function getStoreInfo() {
  try {
    const pool = await getPool();
    await ensureSettingsTable(pool);

    let val = null;
    if (pool.isNeon) {
      const res = await pool.rawPool.query("SELECT value FROM Settings WHERE key = 'store_info'");
      if (res.rows.length > 0) val = res.rows[0].value;
    } else {
      const res = await pool.request().query("SELECT [value] FROM Settings WHERE [key] = 'store_info'");
      if (res.recordset.length > 0) val = res.recordset[0].value;
    }

    if (val) {
      const parsed = JSON.parse(val);
      cachedStoreInfo = { ...DEFAULT_STORE_INFO, ...parsed };
      return cachedStoreInfo;
    }
  } catch (err) {
    console.error('Error reading store_info from DB (using cache):', err.message);
  }
  return cachedStoreInfo;
}

async function saveStoreInfo(info) {
  const pool = await getPool();
  await ensureSettingsTable(pool);
  const merged = {
    storeName: String(info.storeName || DEFAULT_STORE_INFO.storeName).trim(),
    currency: String(info.currency || DEFAULT_STORE_INFO.currency).trim(),
    contactEmail: String(info.contactEmail || DEFAULT_STORE_INFO.contactEmail).trim(),
    phone: String(info.phone || DEFAULT_STORE_INFO.phone).trim()
  };
  const val = JSON.stringify(merged);

  if (pool.isNeon) {
    await pool.rawPool.query(`
      INSERT INTO Settings (key, value, updated_at)
      VALUES ('store_info', $1, CURRENT_TIMESTAMP)
      ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP
    `, [val]);
  } else {
    await pool.request()
      .input('val', sql.NVarChar, val)
      .query(`
        IF EXISTS (SELECT 1 FROM Settings WHERE [key] = 'store_info')
          UPDATE Settings SET [value] = @val, updated_at = GETDATE() WHERE [key] = 'store_info'
        ELSE
          INSERT INTO Settings ([key], [value]) VALUES ('store_info', @val)
      `);
  }

  cachedStoreInfo = merged;
  return cachedStoreInfo;
}

// ─── GLOBAL DEFAULT SHIPPING & RETURNS POLICY (Product Detail Accordion) ───
const DEFAULT_SHIPPING_RETURNS_POLICY = `Shipping Policy
We provide reliable delivery services nationwide across Pakistan.
- Cash on Delivery (COD) available nationwide.
- Delivery typically takes 2–5 business days.

Refund & Return Policy
We do not accept returns based on personal preference (e.g., fragrance like/dislike).
- Returns are only accepted in cases of defective, damaged, or incorrect items, subject to verification and approval.
- Please contact our support team within 48 hours of receiving your parcel with unboxing proof.`;

let cachedShippingPolicy = { content: DEFAULT_SHIPPING_RETURNS_POLICY };

async function getShippingReturnsPolicy() {
  try {
    const pool = await getPool();
    await ensureSettingsTable(pool);

    let val = null;
    if (pool.isNeon) {
      const res = await pool.rawPool.query("SELECT value FROM Settings WHERE key = 'default_shipping_returns'");
      if (res.rows.length > 0) val = res.rows[0].value;
    } else {
      const res = await pool.request().query("SELECT [value] FROM Settings WHERE [key] = 'default_shipping_returns'");
      if (res.recordset.length > 0) val = res.recordset[0].value;
    }

    if (val !== null) {
      cachedShippingPolicy = { content: val };
      return cachedShippingPolicy;
    }
  } catch (err) {
    console.error('Error reading default_shipping_returns from DB:', err.message);
  }
  return cachedShippingPolicy;
}

async function saveShippingReturnsPolicy(content) {
  const pool = await getPool();
  await ensureSettingsTable(pool);
  const val = String(content ?? '');

  if (pool.isNeon) {
    await pool.rawPool.query(`
      INSERT INTO Settings (key, value, updated_at)
      VALUES ('default_shipping_returns', $1, CURRENT_TIMESTAMP)
      ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP
    `, [val]);
  } else {
    await pool.request()
      .input('val', sql.NVarChar, val)
      .query(`
        IF EXISTS (SELECT 1 FROM Settings WHERE [key] = 'default_shipping_returns')
          UPDATE Settings SET [value] = @val, updated_at = GETDATE() WHERE [key] = 'default_shipping_returns'
        ELSE
          INSERT INTO Settings ([key], [value]) VALUES ('default_shipping_returns', @val)
      `);
  }

  cachedShippingPolicy = { content: val };
  return cachedShippingPolicy;
}

// ─── EDITORIAL CATEGORY BANNERS (Homepage Dual/Multi Banner Cards — Admin Full CRUD) ───
const DEFAULT_EDITORIAL_BANNERS = [
  {
    id: 'banner-1',
    kicker: 'WOODY • AMBER • OUD',
    title: 'Gentlemen’s Reserve',
    link_text: 'Shop Collection →',
    link: '/products?category=1',
    image_url: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=1000&q=80'
  },
  {
    id: 'banner-2',
    kicker: 'ROSE • JASMINE • MUSK',
    title: 'Botanical Elegance',
    link_text: 'Shop Collection →',
    link: '/products?category=2',
    image_url: 'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=1000&q=80'
  }
];

let cachedEditorialBanners = [...DEFAULT_EDITORIAL_BANNERS];

async function getEditorialBanners() {
  try {
    const pool = await getPool();
    await ensureSettingsTable(pool);

    let raw = null;
    if (pool.isNeon) {
      const res = await pool.rawPool.query("SELECT value FROM Settings WHERE key = 'editorial_banners'");
      if (res.rows && res.rows.length > 0) raw = res.rows[0].value;
    } else {
      const res = await pool.request().query("SELECT [value] FROM Settings WHERE [key] = 'editorial_banners'");
      if (res.recordset && res.recordset.length > 0) raw = res.recordset[0].value;
    }

    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        cachedEditorialBanners = parsed;
      }
    }
  } catch (err) {
    console.error('Error reading editorial_banners from DB (using cache):', err.message);
  }
  return cachedEditorialBanners;
}

async function saveEditorialBanners(banners) {
  const pool = await getPool();
  await ensureSettingsTable(pool);
  const clean = Array.isArray(banners) ? banners : [];
  const val = JSON.stringify(clean);

  if (pool.isNeon) {
    await pool.rawPool.query(`
      INSERT INTO Settings (key, value, updated_at)
      VALUES ('editorial_banners', $1, CURRENT_TIMESTAMP)
      ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP
    `, [val]);
  } else {
    await pool.request()
      .input('val', sql.NVarChar, val)
      .query(`
        IF EXISTS (SELECT 1 FROM Settings WHERE [key] = 'editorial_banners')
          UPDATE Settings SET [value] = @val, updated_at = GETDATE() WHERE [key] = 'editorial_banners'
        ELSE
          INSERT INTO Settings ([key], [value]) VALUES ('editorial_banners', @val)
      `);
  }

  cachedEditorialBanners = clean;
  return cachedEditorialBanners;
}

module.exports = {
  getDeliverySettings,
  updateDeliverySettings,
  calculateDeliveryFee,
  getHeroSlides,
  saveHeroSlides,
  DEFAULT_HERO_SLIDES,
  getScentFinderSettings,
  saveScentFinderSettings,
  DEFAULT_SCENT_FINDER,
  getOlfactoryLayers,
  saveOlfactoryLayers,
  DEFAULT_OLFACTORY_LAYERS,
  getHeroButtons,
  saveHeroButtons,
  DEFAULT_HERO_BUTTONS,
  getStoreInfo,
  saveStoreInfo,
  DEFAULT_STORE_INFO,
  getShippingReturnsPolicy,
  saveShippingReturnsPolicy,
  DEFAULT_SHIPPING_RETURNS_POLICY,
  getEditorialBanners,
  saveEditorialBanners,
  DEFAULT_EDITORIAL_BANNERS
};
