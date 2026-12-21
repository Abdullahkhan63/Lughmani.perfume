const express = require('express');
const { getPool, sql, isNeon } = require('../config/db');

const router = express.Router();

// GET /api/products - List all products (with optional category filter)
router.get('/', async (req, res) => {
  try {
    const pool = await getPool();
    const { category } = req.query;

    let query = `
      SELECT p.*, c.name as category_name 
      FROM Products p 
      LEFT JOIN Categories c ON p.category_id = c.id
    `;

    const request = pool.request();

    if (category) {
      query += ' WHERE p.category_id = @categoryId';
      request.input('categoryId', sql.Int, category);
    }

    query += ' ORDER BY p.created_at DESC';

    const result = await request.query(query);
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.json(result.recordset);
  } catch (err) {
    console.error('Products error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/products/featured - Featured products for homepage
router.get('/featured', async (req, res) => {
  try {
    const pool = await getPool();
    // Use boolean true for PostgreSQL (Neon), integer 1 for MSSQL
    const featuredValue = pool.isNeon ? 'true' : '1';
    const result = await pool.request().query(`
      SELECT p.*, c.name as category_name 
      FROM Products p 
      LEFT JOIN Categories c ON p.category_id = c.id
      WHERE p.featured = ${featuredValue}
      ORDER BY p.created_at DESC
    `);
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.json(result.recordset);
  } catch (err) {
    console.error('Featured products error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/products/:id - Single product with variants
router.get('/:id', async (req, res) => {
  try {
    const pool = await getPool();

    const productResult = await pool.request()
      .input('id', sql.Int, req.params.id)
      .query(`
        SELECT p.*, c.name as category_name 
        FROM Products p 
        LEFT JOIN Categories c ON p.category_id = c.id
        WHERE p.id = @id
      `);

    if (productResult.recordset.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const variantsResult = await pool.request()
      .input('productId', sql.Int, req.params.id)
      .query('SELECT * FROM ProductVariants WHERE product_id = @productId ORDER BY variant_price');

    const product = productResult.recordset[0];
    product.variants = variantsResult.recordset;

    res.json(product);
  } catch (err) {
    console.error('Product detail error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

module.exports = router;
