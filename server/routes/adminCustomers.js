const express = require('express');
const { getPool, sql } = require('../config/db');
const { adminAuthMiddleware } = require('../middleware/auth');

const router = express.Router();
router.use(adminAuthMiddleware);

// GET /api/admin/customers - list all customers with order count/spend
router.get('/', async (req, res) => {
  try {
    const pool = await getPool();
    const { page = 1, limit = 20, search = '' } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let where = 'WHERE 1=1';
    const request = pool.request();

    if (search) {
      where += ' AND (u.name LIKE @search OR u.email LIKE @search OR u.phone LIKE @search)';
      request.input('search', sql.NVarChar, `%${search}%`);
    }

    request.input('offset', sql.Int, offset);
    request.input('limit', sql.Int, parseInt(limit));

    const result = await request.query(`
      SELECT u.id, u.name, u.email, u.phone, u.address, u.created_at,
             COUNT(o.id) as order_count,
             ISNULL(SUM(o.total), 0) as total_spent
      FROM Users u
      LEFT JOIN Orders o ON o.user_id = u.id
      ${where}
      GROUP BY u.id, u.name, u.email, u.phone, u.address, u.created_at
      ORDER BY u.created_at DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `);

    const countReq = pool.request();
    if (search) countReq.input('search', sql.NVarChar, `%${search}%`);
    const countResult = await countReq.query(`SELECT COUNT(*) as total FROM Users u ${where}`);

    res.json({
      customers: result.recordset,
      total: countResult.recordset[0].total,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(countResult.recordset[0].total / parseInt(limit))
    });
  } catch (err) {
    console.error('Admin customers error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/admin/customers/:id - single customer with order history
router.get('/:id', async (req, res) => {
  try {
    const pool = await getPool();

    const result = await pool.request()
      .input('id', sql.Int, parseInt(req.params.id))
      .query('SELECT id, name, email, phone, address, created_at FROM Users WHERE id = @id');

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Customer not found.' });
    }

    const customer = result.recordset[0];

    const orders = await pool.request()
      .input('userId', sql.Int, customer.id)
      .query('SELECT * FROM Orders WHERE user_id = @userId ORDER BY created_at DESC');

    customer.orders = orders.recordset;
    customer.order_count = orders.recordset.length;
    customer.total_spent = orders.recordset.reduce((sum, o) => sum + parseFloat(o.total), 0);

    res.json(customer);
  } catch (err) {
    console.error('Admin customer detail error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

module.exports = router;
