const express = require('express');
const { getPool, sql } = require('../config/db');

const router = express.Router();

// Common Fragrance FAQs for Question & Answer section
const FRAGRANCE_FAQS = [
  {
    category: 'Fragrance & Quality',
    question: 'How long do Lughmani Perfumes last on skin and clothing?',
    answer: 'All Lughmani Perfumes are blended at Extrait de Parfum and Eau de Parfum concentrations (20%–30% fragrance oils). They typically project strongly for 4 to 6 hours and linger comfortably on skin for 10 to 14+ hours, with fabrics holding the scent for several days.'
  },
  {
    category: 'Fragrance & Quality',
    question: 'What is the difference between Attars and Spray Perfumes?',
    answer: 'Attars are 100% pure, alcohol-free concentrated perfume oils applied via a glass rod to pulse points. Our spray perfumes are French-standard alcohol-based Extrait/EDP sprays engineered for wide sillage and luxurious cloud projection.'
  },
  {
    category: 'Ordering & Delivery',
    question: 'Do you offer Cash on Delivery (COD) across Pakistan?',
    answer: 'Yes! We provide Cash on Delivery (COD) across all cities and towns in Pakistan, including Karachi, Lahore, Islamabad, Rawalpindi, Faisalabad, Peshawar, Multan, and beyond.'
  },
  {
    category: 'Ordering & Delivery',
    question: 'How quickly will I receive my perfume after ordering?',
    answer: 'Orders in major metropolitan hubs (Karachi, Lahore, Islamabad) are usually delivered in 1 to 3 business days. Other regions take 2 to 4 business days. You will receive an SMS with your order number and courier tracking link upon dispatch.'
  },
  {
    category: 'Usage & Gifting',
    question: 'Where should I apply perfume for maximum longevity and sillage?',
    answer: 'Apply to warm pulse points: the sides of the neck, behind the ears, on collarbones, and inner wrists. Never rub your wrists together after spraying, as this crushes the delicate top notes. Spraying on clothing also extends wear time significantly.'
  },
  {
    category: 'Returns & Authenticity',
    question: 'Are all Lughmani fragrances 100% original and safe for skin?',
    answer: 'Yes. Every bottle is formulated with IFRA-compliant premium ingredients, natural essential oils, and imported high-grade aroma molecules. They are dermatologically safe for regular skin application.'
  }
];

// GET /api/reviews/faqs - Return FAQs
router.get('/faqs', (req, res) => {
  res.json(FRAGRANCE_FAQS);
});

// GET /api/reviews - Get reviews list and summary statistics
router.get('/', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT * FROM Reviews 
      ORDER BY created_at DESC
    `);

    const reviews = result.recordset;
    const total = reviews.length;
    const avg = total > 0 
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / total).toFixed(1) 
      : '5.0';

    const breakdown = {
      5: reviews.filter(r => r.rating === 5).length,
      4: reviews.filter(r => r.rating === 4).length,
      3: reviews.filter(r => r.rating === 3).length,
      2: reviews.filter(r => r.rating === 2).length,
      1: reviews.filter(r => r.rating === 1).length,
    };

    res.json({
      reviews,
      total,
      averageRating: parseFloat(avg),
      breakdown,
      faqs: FRAGRANCE_FAQS
    });
  } catch (err) {
    console.error('Fetch reviews error:', err);
    res.status(500).json({ error: 'Server error fetching reviews.' });
  }
});

// POST /api/reviews - Submit a customer review
router.post('/', async (req, res) => {
  try {
    const { user_name, user_email, product_name, rating, title, comment } = req.body;

    if (!user_name || !product_name || !comment) {
      return res.status(400).json({ error: 'Name, product name, and review comment are required.' });
    }

    const starRating = Math.max(1, Math.min(5, parseInt(rating) || 5));
    const pool = await getPool();

    const insertRes = await pool.request()
      .input('userName', sql.NVarChar, String(user_name).trim())
      .input('userEmail', sql.NVarChar, user_email ? String(user_email).trim() : null)
      .input('productName', sql.NVarChar, String(product_name).trim())
      .input('rating', sql.Int, starRating)
      .input('title', sql.NVarChar, title ? String(title).trim() : 'Verified Customer Review')
      .input('comment', sql.NVarChar, String(comment).trim())
      .query(`
        INSERT INTO Reviews (user_name, user_email, product_name, rating, title, comment, verified_purchase)
        OUTPUT INSERTED.*
        VALUES (@userName, @userEmail, @productName, @rating, @title, @comment, true)
      `);

    res.status(201).json({
      message: 'Thank you for your valuable review! Your feedback inspires our craft.',
      review: insertRes.recordset[0]
    });
  } catch (err) {
    console.error('Submit review error:', err);
    res.status(500).json({ error: 'Server error submitting review.' });
  }
});

// POST /api/reviews/feedback - Submit general customer feedback / suggestion
router.post('/feedback', async (req, res) => {
  try {
    const { name, email, feedback_type, message } = req.body;

    if (!name || !email || !message) {
      return res.status(400).json({ error: 'Name, email, and message are required.' });
    }

    const pool = await getPool();
    await pool.request()
      .input('name', sql.NVarChar, String(name).trim())
      .input('email', sql.NVarChar, String(email).trim())
      .input('type', sql.NVarChar, feedback_type || 'general')
      .input('message', sql.NVarChar, String(message).trim())
      .query(`
        INSERT INTO CustomerFeedback (name, email, feedback_type, message)
        VALUES (@name, @email, @type, @message)
      `);

    res.status(201).json({
      message: 'Thank you for your feedback! Our management and fragrance team review every submission.'
    });
  } catch (err) {
    console.error('Submit feedback error:', err);
    res.status(500).json({ error: 'Server error submitting feedback.' });
  }
});

module.exports = router;

