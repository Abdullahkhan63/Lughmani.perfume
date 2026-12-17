const express = require('express');
const { getPool, sql } = require('../config/db');
const { adminAuthMiddleware } = require('../middleware/auth');

const router = express.Router();
router.use(adminAuthMiddleware);

// GET /api/admin/categories
router.get('/', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT c.*, COUNT(p.id) as product_count
      FROM Categories c
      LEFT JOIN Products p ON p.category_id = c.id
      GROUP BY c.id, c.name, c.description, c.image_url
      ORDER BY c.id
    `);
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ error: 'Server error.' });
  }
});

// POST /api/admin/categories
router.post('/', async (req, res) => {
  try {
    const { name, description, image_url } = req.body;
    if (!name) return res.status(400).json({ error: 'Category name is required.' });

    const pool = await getPool();
    const result = await pool.request()
      .input('name', sql.NVarChar, name)
      .input('description', sql.NVarChar, description || null)
      .input('image_url', sql.NVarChar, image_url || null)
      .query(`
        INSERT INTO Categories (name, description, image_url) 
        OUTPUT INSERTED.*
        VALUES (@name, @description, @image_url)
      `);

    res.status(201).json({ message: 'Category created.', category: result.recordset[0] });
  } catch (err) {
    res.status(500).json({ error: 'Server error.' });
  }
});

// PUT /api/admin/categories/:id
router.put('/:id', async (req, res) => {
  try {
    const { name, description, image_url } = req.body;
    const pool = await getPool();

    await pool.request()
      .input('id', sql.Int, parseInt(req.params.id))
      .input('name', sql.NVarChar, name)
      .input('description', sql.NVarChar, description || null)
      .input('image_url', sql.NVarChar, image_url || null)
      .query('UPDATE Categories SET name=@name, description=@description, image_url=@image_url WHERE id=@id');

    res.json({ message: 'Category updated.' });
  } catch (err) {
    res.status(500).json({ error: 'Server error.' });
  }
});

// DELETE /api/admin/categories/:id
router.delete('/:id', async (req, res) => {
  try {
    const pool = await getPool();
    const catId = parseInt(req.params.id);

    // Check if any products use this category
    const check = await pool.request()
      .input('id', sql.Int, catId)
      .query('SELECT COUNT(*) as cnt FROM Products WHERE category_id = @id');

    if (check.recordset[0].cnt > 0) {
      return res.status(400).json({ error: 'Cannot delete category with existing products. Reassign products first.' });
    }

    await pool.request()
      .input('id', sql.Int, catId)
      .query('DELETE FROM Categories WHERE id = @id');

    res.json({ message: 'Category deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Server error.' });
  }
});

module.exports = router;
