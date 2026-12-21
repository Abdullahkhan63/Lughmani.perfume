const express = require('express');
const { getPool, sql } = require('../config/db');

const router = express.Router();

// GET /api/categories
router.get('/', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query('SELECT * FROM Categories ORDER BY id');
    res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600');
    res.json(result.recordset);
  } catch (err) {
    console.error('Categories error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/categories/:id
router.get('/:id', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('id', sql.Int, req.params.id)
      .query('SELECT * FROM Categories WHERE id = @id');

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    res.json(result.recordset[0]);
  } catch (err) {
    console.error('Category error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

module.exports = router;
