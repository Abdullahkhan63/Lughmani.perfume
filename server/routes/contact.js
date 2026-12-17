const express = require('express');
const { getPool, sql } = require('../config/db');

const router = express.Router();

// GET /api/contact/info - Public contact & social handles
router.get('/info', (req, res) => {
  res.json({
    phone: '03373746373',
    phoneFormatted: '+92 337 3746373',
    email: 'Lughmaniperfumes@gmail.com',
    supportEmail: 'support@lughmani.com',
    address: 'Lughmani Perfumes Luxury Fragrances, Pakistan',
    socials: {
      tiktok: {
        handle: 'lughmani.purfumes',
        url: 'https://www.tiktok.com/@lughmani.purfumes'
      },
      instagram: {
        handle: 'lughmani.perfumes',
        url: 'https://www.instagram.com/lughmani.perfumes'
      },
      facebook: {
        handle: 'lughmani.perfumes',
        url: 'https://www.facebook.com/lughmani.perfumes'
      }
    }
  });
});

// POST /api/contact - Submit contact inquiry
router.post('/', async (req, res) => {
  try {
    const { name, email, phone, subject, message } = req.body;

    if (!name || !email || !message) {
      return res.status(400).json({ error: 'Name, email, and message are required.' });
    }

    const pool = await getPool();
    await pool.request()
      .input('name', sql.NVarChar, String(name).trim())
      .input('email', sql.NVarChar, String(email).trim())
      .input('phone', sql.NVarChar, phone ? String(phone).trim() : '03373746373')
      .input('subject', sql.NVarChar, subject ? String(subject).trim() : 'General Inquiry')
      .input('message', sql.NVarChar, String(message).trim())
      .query(`
        INSERT INTO ContactMessages (name, email, phone, subject, message)
        VALUES (@name, @email, @phone, @subject, @message)
      `);

    res.status(201).json({
      message: 'Thank you for reaching out to Lughmani Perfumes! We have received your message and will get back to you shortly.'
    });
  } catch (err) {
    console.error('Contact submit error:', err);
    res.status(500).json({ error: 'Server error submitting inquiry.' });
  }
});

// POST /api/contact/career - Submit job / career application
router.post('/career', async (req, res) => {
  try {
    const { name, email, phone, position, experience, portfolio, cover_note } = req.body;

    if (!name || !email || !position) {
      return res.status(400).json({ error: 'Name, email, and position are required.' });
    }

    const pool = await getPool();
    await pool.request()
      .input('name', sql.NVarChar, String(name).trim())
      .input('email', sql.NVarChar, String(email).trim())
      .input('phone', sql.NVarChar, phone ? String(phone).trim() : null)
      .input('position', sql.NVarChar, String(position).trim())
      .input('experience', sql.NVarChar, experience ? String(experience).trim() : null)
      .input('portfolio', sql.NVarChar, portfolio ? String(portfolio).trim() : null)
      .input('cover_note', sql.NVarChar, cover_note ? String(cover_note).trim() : null)
      .query(`
        INSERT INTO CareerApplications (name, email, phone, position, experience, portfolio, cover_note)
        VALUES (@name, @email, @phone, @position, @experience, @portfolio, @cover_note)
      `);

    res.status(201).json({
      message: 'Thank you for applying to Lughmani Perfumes! Our talent team will review your application and reach out if your profile matches.'
    });
  } catch (err) {
    console.error('Career submit error:', err);
    res.status(500).json({ error: 'Server error submitting application.' });
  }
});

module.exports = router;

