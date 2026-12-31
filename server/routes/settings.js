const express = require('express');
const { getDeliverySettings, getHeroSlides, getScentFinderSettings, getOlfactoryLayers, getHeroButtons, getStoreInfo, getShippingReturnsPolicy, getEditorialBanners } = require('../services/settingsService');

const router = express.Router();

// GET /api/settings/editorial-banners - Public endpoint for Homepage Editorial Category Banners
router.get('/editorial-banners', async (req, res) => {
  try {
    const banners = await getEditorialBanners();
    res.json(banners);
  } catch (err) {
    console.error('Fetch editorial banners error:', err);
    res.status(500).json({ error: 'Failed to fetch editorial banners.' });
  }
});

// GET /api/settings/hero-buttons - Public endpoint for Hero CTA buttons
router.get('/hero-buttons', async (req, res) => {
  try {
    const buttons = await getHeroButtons();
    res.json(buttons);
  } catch (err) {
    console.error('Fetch hero buttons error:', err);
    res.status(500).json({ error: 'Failed to fetch hero buttons.' });
  }
});

// GET /api/settings/olfactory-layers - Public endpoint for "The Olfactory Architecture" section
router.get('/olfactory-layers', async (req, res) => {
  try {
    const config = await getOlfactoryLayers();
    res.json(config);
  } catch (err) {
    console.error('Fetch olfactory layers error:', err);
    res.status(500).json({ error: 'Failed to fetch olfactory layers.' });
  }
});

// GET /api/settings/scent-finder - Public endpoint for homepage "Find Your Signature Scent" section
router.get('/scent-finder', async (req, res) => {
  try {
    const config = await getScentFinderSettings();
    res.json(config);
  } catch (err) {
    console.error('Fetch scent finder settings error:', err);
    res.status(500).json({ error: 'Failed to fetch scent finder settings.' });
  }
});

// GET /api/settings/hero-slides - Public endpoint for storefront auto-rotating hero slider
router.get('/hero-slides', async (req, res) => {
  try {
    const slides = await getHeroSlides();
    res.json(slides);
  } catch (err) {
    console.error('Fetch hero slides error:', err);
    res.status(500).json({ error: 'Failed to fetch hero slides.' });
  }
});

// GET /api/settings/delivery - Public endpoint for storefront delivery options & fees
router.get('/delivery', async (req, res) => {
  try {
    const settings = await getDeliverySettings();
    res.json(settings);
  } catch (err) {
    console.error('Fetch delivery settings error:', err);
    res.status(500).json({ error: 'Failed to fetch delivery settings.' });
  }
});

// GET /api/settings/shipping-returns - Public endpoint for default Product Detail Shipping & Returns policy
router.get('/shipping-returns', async (req, res) => {
  try {
    const policy = await getShippingReturnsPolicy();
    res.json(policy);
  } catch (err) {
    console.error('Fetch shipping returns policy error:', err);
    res.status(500).json({ error: 'Failed to fetch shipping & returns policy.' });
  }
});

// GET /api/settings/store-info - Public endpoint for Brand Name, Currency, Email, Phone
router.get('/store-info', async (req, res) => {
  try {
    const info = await getStoreInfo();
    res.json(info);
  } catch (err) {
    console.error('Fetch store info error:', err);
    res.status(500).json({ error: 'Failed to fetch store info.' });
  }
});

// GET /api/settings - General public settings
router.get('/', async (req, res) => {
  try {
    const [delivery, storeInfo] = await Promise.all([getDeliverySettings(), getStoreInfo()]);
    res.json({
      storeName: storeInfo.storeName,
      currency: storeInfo.currency,
      contactEmail: storeInfo.contactEmail,
      phone: storeInfo.phone,
      currencySymbol: 'Rs.',
      delivery
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch settings.' });
  }
});

module.exports = router;

