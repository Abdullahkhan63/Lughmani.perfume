const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { getPool, sql } = require('../config/db');
const { adminAuthMiddleware, ADMIN_JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// Rate limit admin login: 10 attempts per 15 minutes
const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many login attempts. Please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Helper to normalize login identifier (username, email, or phone number)
function normalizeIdentifier(raw) {
  const trimmed = String(raw || '').trim();
  // If it looks like a phone number (mostly digits, +, -, spaces), strip spaces/dashes
  if (/^[+\d\s\-()]{7,20}$/.test(trimmed)) {
    return trimmed.replace(/[\s\-()]/g, '');
  }
  return trimmed.toLowerCase();
}

// POST /api/admin/auth/signup - Public admin registration (Username, Gmail/Email, or Phone Number + Password — NO SMTP needed)
router.post('/signup', adminLoginLimiter, async (req, res) => {
  try {
    const rawIdentifier = req.body.identifier || req.body.username || req.body.email || req.body.phone || '';
    const { name, password } = req.body;
    const cleanId = normalizeIdentifier(rawIdentifier);

    if (!cleanId || !password) {
      return res.status(400).json({ error: 'Username, email, or phone number and password are required.' });
    }
    if (cleanId.length < 3) {
      return res.status(400).json({ error: 'Username / Email / Phone must be at least 3 characters.' });
    }
    if (cleanId.includes('@') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanId)) {
      return res.status(400).json({ error: 'Please enter a valid email address (e.g. yourname@gmail.com).' });
    }
    if (String(password).length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters long.' });
    }

    const pool = await getPool();

    const existing = await pool.request()
      .input('email', sql.NVarChar, cleanId)
      .query('SELECT id FROM Admins WHERE LOWER(email) = @email');

    if (existing.recordset.length > 0) {
      return res.status(400).json({ error: 'An admin account with this username, email, or phone number already exists. Please Sign In instead.' });
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);
    const displayName = (name && String(name).trim()) ? String(name).trim() : cleanId;

    const insertResult = await pool.request()
      .input('name', sql.NVarChar, displayName)
      .input('email', sql.NVarChar, cleanId)
      .input('password', sql.NVarChar, hashedPassword)
      .input('role', sql.NVarChar, 'admin')
      .query(`
        INSERT INTO Admins (name, email, password, role)
        OUTPUT INSERTED.id, INSERTED.name, INSERTED.email, INSERTED.role
        VALUES (@name, @email, @password, @role)
      `);

    const created = insertResult.recordset[0];
    const token = jwt.sign(
      { id: created.id, name: created.name, email: created.email, role: created.role, isAdmin: true },
      ADMIN_JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.status(201).json({
      message: 'Admin account created successfully!',
      admin: { id: created.id, name: created.name, email: created.email, role: created.role },
      token
    });
  } catch (err) {
    console.error('Admin signup error:', err);
    res.status(500).json({ error: 'Server error while creating admin account.' });
  }
});

// POST /api/admin/auth/login
router.post('/login', adminLoginLimiter, async (req, res) => {
  try {
    const rawIdentifier = req.body.identifier || req.body.username || req.body.email || req.body.phone || '';
    const identifier = normalizeIdentifier(rawIdentifier);
    const { password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Username, email, or phone number and password are required.' });
    }

    const pool = await getPool();

    const result = await pool.request()
      .input('identifier', sql.NVarChar, identifier)
      .query('SELECT * FROM Admins WHERE LOWER(email) = @identifier OR LOWER(name) = @identifier');

    if (result.recordset.length === 0) {
      return res.status(401).json({ error: 'Invalid username/email/phone or password.' });
    }

    const admin = result.recordset[0];

    const isValid = await bcrypt.compare(password, admin.password);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid username/email/phone or password.' });
    }

    const token = jwt.sign(
      { id: admin.id, name: admin.name, email: admin.email, role: admin.role, isAdmin: true },
      ADMIN_JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.json({
      message: 'Admin login successful!',
      admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role },
      token
    });
  } catch (err) {
    console.error('Admin login error:', err);
    res.status(500).json({ error: 'Server error during login.' });
  }
});

// GET /api/admin/auth/me - verify token and get admin info
router.get('/me', adminAuthMiddleware, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('id', sql.Int, req.admin.id)
      .query('SELECT id, name, email, role, created_at FROM Admins WHERE id = @id');

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Admin not found.' });
    }

    res.json(result.recordset[0]);
  } catch (err) {
    console.error('Admin me error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/admin/auth/admins - list all admin accounts
router.get('/admins', adminAuthMiddleware, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request()
      .query('SELECT id, name, email, role, created_at FROM Admins ORDER BY id ASC');
    res.json(result.recordset);
  } catch (err) {
    console.error('List admins error:', err);
    res.status(500).json({ error: 'Failed to load admin accounts.' });
  }
});

// PUT /api/admin/auth/credentials - update currently logged-in admin's username/name/password
router.put('/credentials', adminAuthMiddleware, async (req, res) => {
  try {
    const { username, name, newPassword } = req.body;
    const cleanUsername = (username || '').trim().toLowerCase();
    const cleanName = (name || '').trim();

    if (!cleanUsername) {
      return res.status(400).json({ error: 'Username / Login ID is required.' });
    }
    if (newPassword && newPassword.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters long.' });
    }

    const pool = await getPool();

    // Check if username is already taken by another admin
    const existing = await pool.request()
      .input('email', sql.NVarChar, cleanUsername)
      .input('id', sql.Int, req.admin.id)
      .query('SELECT id FROM Admins WHERE LOWER(email) = @email AND id != @id');

    if (existing.recordset.length > 0) {
      return res.status(400).json({ error: 'That username is already in use by another admin.' });
    }

    const displayName = cleanName || cleanUsername;

    if (newPassword) {
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await pool.request()
        .input('id', sql.Int, req.admin.id)
        .input('name', sql.NVarChar, displayName)
        .input('email', sql.NVarChar, cleanUsername)
        .input('password', sql.NVarChar, hashedPassword)
        .query('UPDATE Admins SET name = @name, email = @email, password = @password WHERE id = @id');
    } else {
      await pool.request()
        .input('id', sql.Int, req.admin.id)
        .input('name', sql.NVarChar, displayName)
        .input('email', sql.NVarChar, cleanUsername)
        .query('UPDATE Admins SET name = @name, email = @email WHERE id = @id');
    }

    const updatedResult = await pool.request()
      .input('id', sql.Int, req.admin.id)
      .query('SELECT id, name, email, role FROM Admins WHERE id = @id');

    const updatedAdmin = updatedResult.recordset[0];
    const token = jwt.sign(
      { id: updatedAdmin.id, name: updatedAdmin.name, email: updatedAdmin.email, role: updatedAdmin.role, isAdmin: true },
      ADMIN_JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.json({
      message: 'Admin credentials updated successfully!',
      admin: updatedAdmin,
      token
    });
  } catch (err) {
    console.error('Update admin credentials error:', err);
    res.status(500).json({ error: 'Failed to update admin credentials.' });
  }
});

// POST /api/admin/auth/register - create a new admin account with custom username & password
router.post('/register', adminAuthMiddleware, async (req, res) => {
  try {
    const { username, name, password, role } = req.body;
    const cleanUsername = (username || '').trim().toLowerCase();
    const cleanName = (name || cleanUsername).trim();

    if (!cleanUsername || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }
    if (password.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters long.' });
    }

    const pool = await getPool();

    const existing = await pool.request()
      .input('email', sql.NVarChar, cleanUsername)
      .query('SELECT id FROM Admins WHERE LOWER(email) = @email');

    if (existing.recordset.length > 0) {
      return res.status(400).json({ error: 'An admin with this username already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const adminRole = role || 'admin';

    const insertResult = await pool.request()
      .input('name', sql.NVarChar, cleanName)
      .input('email', sql.NVarChar, cleanUsername)
      .input('password', sql.NVarChar, hashedPassword)
      .input('role', sql.NVarChar, adminRole)
      .query(`
        INSERT INTO Admins (name, email, password, role)
        OUTPUT INSERTED.id, INSERTED.name, INSERTED.email, INSERTED.role
        VALUES (@name, @email, @password, @role)
      `);

    const created = insertResult.recordset[0];
    res.status(201).json({
      message: 'New admin account created successfully!',
      admin: { id: created.id, name: created.name, email: created.email, role: created.role }
    });
  } catch (err) {
    console.error('Create admin error:', err);
    res.status(500).json({ error: 'Failed to create admin account.' });
  }
});

// DELETE /api/admin/auth/admins/:id - delete another admin account
router.delete('/admins/:id', adminAuthMiddleware, async (req, res) => {
  try {
    const targetId = parseInt(req.params.id, 10);
    if (targetId === req.admin.id) {
      return res.status(400).json({ error: 'You cannot delete your own currently logged-in account.' });
    }

    const pool = await getPool();
    await pool.request()
      .input('id', sql.Int, targetId)
      .query('DELETE FROM Admins WHERE id = @id');

    res.json({ message: 'Admin account deleted successfully.' });
  } catch (err) {
    console.error('Delete admin error:', err);
    res.status(500).json({ error: 'Failed to delete admin account.' });
  }
});

module.exports = router;
