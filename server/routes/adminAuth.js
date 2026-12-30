const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const { getPool, sql } = require('../config/db');
const { adminAuthMiddleware, ADMIN_JWT_SECRET } = require('../middleware/auth');
const { sendEmail } = require('../services/notificationService');

const OWNER_APPROVAL_EMAIL = process.env.OWNER_APPROVAL_EMAIL || 'ahtishamlughmani81@gmail.com';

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

// POST /api/admin/auth/signup - Request Admin Access (Requires Owner Approval via Email to ahtishamlughmani81@gmail.com)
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
      .query('SELECT id, status FROM Admins WHERE LOWER(email) = @email');

    if (existing.recordset.length > 0) {
      const exStatus = existing.recordset[0].status || 'approved';
      if (exStatus === 'pending') {
        return res.status(400).json({
          error: `An access request for "${cleanId}" is already pending approval from ${OWNER_APPROVAL_EMAIL}.`
        });
      }
      return res.status(400).json({ error: 'An admin account with this username, email, or phone number already exists. Please Sign In instead.' });
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);
    const displayName = (name && String(name).trim()) ? String(name).trim() : cleanId;
    const approvalToken = crypto.randomBytes(32).toString('hex');

    await pool.request()
      .input('name', sql.NVarChar, displayName)
      .input('email', sql.NVarChar, cleanId)
      .input('password', sql.NVarChar, hashedPassword)
      .input('role', sql.NVarChar, 'admin')
      .input('status', sql.NVarChar, 'pending')
      .input('token', sql.NVarChar, approvalToken)
      .query(`
        INSERT INTO Admins (name, email, password, role, status, approval_token)
        VALUES (@name, @email, @password, @role, @status, @token)
      `);

    // Build 1-click Approve / Reject links pointing to the live public URL
    const baseUrl = (process.env.FRONTEND_URL || 'https://lughmaniperfume.vercel.app').replace(/\/$/, '');
    const approveUrl = `${baseUrl}/api/admin/auth/approval/${approvalToken}?action=approve`;
    const rejectUrl = `${baseUrl}/api/admin/auth/approval/${approvalToken}?action=reject`;
    const reqTime = new Date().toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' });

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #E6DDD2;border-radius:8px;overflow:hidden;">
        <div style="background:#1E1B18;padding:24px;text-align:center;border-bottom:3px solid #C9A96E;">
          <div style="font-family:Georgia,serif;font-size:20px;letter-spacing:3px;color:#FBF9F7;font-weight:700;">LUGHMANI PERFUME</div>
          <div style="font-size:11px;letter-spacing:2px;color:#C9A96E;text-transform:uppercase;margin-top:4px;">Admin Access Approval Request</div>
        </div>
        <div style="padding:28px 26px;color:#1E1B18;">
          <h2 style="font-family:Georgia,serif;margin:0 0 12px;font-size:20px;">New Admin Account Request</h2>
          <p style="font-size:14px;color:#5C544C;line-height:1.6;margin:0 0 18px;">
            Someone has requested to create an account and access the <strong>Lughmani Perfume Admin Panel</strong>. They cannot sign in or make any changes unless you approve this request.
          </p>
          <div style="background:#FBF9F7;border:1px solid #E6DDD2;border-radius:6px;padding:14px 18px;font-size:14px;line-height:1.8;margin-bottom:24px;">
            <div><strong>Name:</strong> ${displayName.replace(/</g, '&lt;')}</div>
            <div><strong>Username / Email / Phone:</strong> ${cleanId.replace(/</g, '&lt;')}</div>
            <div><strong>Requested At:</strong> ${reqTime}</div>
          </div>
          <div style="text-align:center;margin-bottom:16px;">
            <a href="${approveUrl}" style="display:inline-block;background:#15803D;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:13px;letter-spacing:1px;padding:13px 26px;border-radius:5px;margin:6px;">
              ✓ APPROVE ACCESS
            </a>
            <a href="${rejectUrl}" style="display:inline-block;background:#B91C1C;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:13px;letter-spacing:1px;padding:13px 26px;border-radius:5px;margin:6px;">
              ✕ REJECT REQUEST
            </a>
          </div>
          <p style="font-size:12px;color:#888;text-align:center;margin:16px 0 0;">
            If you do not recognize this person, click Reject Request or simply ignore this email.
          </p>
        </div>
      </div>
    `;

    const text = `New Lughmani Perfume Admin Account Request\n\nName: ${displayName}\nIdentifier: ${cleanId}\nRequested At: ${reqTime}\n\nApprove Access: ${approveUrl}\nReject Request: ${rejectUrl}\n\nThey cannot sign in until you approve.`;

    // Send approval email to store owner
    sendEmail({
      to: OWNER_APPROVAL_EMAIL,
      subject: `Admin Access Request: ${displayName} (${cleanId}) - Lughmani Perfume`,
      html,
      text
    }).catch((err) => console.error('Owner approval email error:', err.message));

    res.status(202).json({
      pendingApproval: true,
      message: `Your admin access request has been sent to the store owner (${OWNER_APPROVAL_EMAIL}). Once approved, you will be able to sign in.`
    });
  } catch (err) {
    console.error('Admin signup error:', err);
    res.status(500).json({ error: 'Server error while requesting admin account.' });
  }
});

// GET /api/admin/auth/approval/:token?action=approve|reject - 1-click Owner Email Approval Handler
router.get('/approval/:token', async (req, res) => {
  const renderPage = (title, heading, body, accentColor = '#C9A96E') => {
    const loginUrl = `${(process.env.FRONTEND_URL || 'https://lughmaniperfume.vercel.app').replace(/\/$/, '')}/admin/login`;
    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${title} — Lughmani Perfume</title></head>
<body style="margin:0;padding:32px 16px;background:#F5EFE8;font-family:'Helvetica Neue',Arial,sans-serif;color:#1E1B18;display:flex;align-items:center;justify-content:center;min-height:90vh;">
  <div style="max-width:480px;width:100%;background:#FFFFFF;border:1px solid #E6DDD2;border-radius:8px;overflow:hidden;box-shadow:0 12px 32px rgba(0,0,0,0.08);text-align:center;">
    <div style="background:#1E1B18;padding:24px;border-bottom:3px solid ${accentColor};">
      <div style="font-family:Georgia,serif;font-size:20px;letter-spacing:3px;color:#FBF9F7;font-weight:700;">LUGHMANI PERFUME</div>
      <div style="font-size:10px;letter-spacing:2px;color:#C9A96E;text-transform:uppercase;margin-top:4px;">Admin Security Approval</div>
    </div>
    <div style="padding:32px 26px;">
      <h2 style="font-family:Georgia,serif;margin:0 0 12px;font-size:22px;color:${accentColor};">${heading}</h2>
      <p style="font-size:14.5px;color:#5C544C;line-height:1.65;margin:0 0 24px;">${body}</p>
      <a href="${loginUrl}" style="display:inline-block;background:#1E1B18;color:#C9A96E;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;padding:12px 26px;border-radius:4px;">Open Admin Panel</a>
    </div>
  </div>
</body></html>`;
  };

  try {
    const token = String(req.params.token || '').trim();
    const action = String(req.query.action || 'approve').toLowerCase();

    if (!token || token.length < 16) {
      return res.status(400).send(renderPage('Invalid Link', 'Invalid Approval Link', 'This approval link is malformed or invalid.', '#B91C1C'));
    }

    const pool = await getPool();
    const found = await pool.request()
      .input('token', sql.NVarChar, token)
      .query('SELECT id, name, email, status FROM Admins WHERE approval_token = @token');

    if (found.recordset.length === 0) {
      return res.status(404).send(renderPage('Already Processed', 'Link Already Used or Expired', 'This admin access request has already been approved, rejected, or expired.', '#9C784E'));
    }

    const target = found.recordset[0];

    if (action === 'reject') {
      await pool.request().input('id', sql.Int, target.id).query('DELETE FROM Admins WHERE id = @id');
      return res.status(200).send(renderPage(
        'Request Rejected',
        '✕ Access Request Rejected',
        `The admin account request from <strong>${target.name}</strong> (${target.email}) has been rejected and removed. They will not be able to access the Admin Panel.`,
        '#B91C1C'
      ));
    }

    await pool.request()
      .input('id', sql.Int, target.id)
      .query("UPDATE Admins SET status = 'approved', approval_token = NULL WHERE id = @id");

    return res.status(200).send(renderPage(
      'Access Approved',
      '✓ Admin Access Approved',
      `<strong>${target.name}</strong> (${target.email}) is now approved and can sign in to the Lughmani Perfume Admin Panel.`,
      '#15803D'
    ));
  } catch (err) {
    console.error('Admin approval handler error:', err);
    return res.status(500).send(renderPage('Error', 'Approval Error', 'A server error occurred while processing this approval.', '#B91C1C'));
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

    const accountStatus = admin.status || 'approved';
    if (accountStatus === 'pending') {
      return res.status(403).json({
        error: `Your admin account is pending approval from the store owner (${OWNER_APPROVAL_EMAIL}). You can sign in once approved.`
      });
    }
    if (accountStatus === 'rejected') {
      return res.status(403).json({
        error: 'Your admin access request was rejected by the store owner.'
      });
    }

    const token = jwt.sign(
      { id: admin.id, name: admin.name, email: admin.email, role: admin.role, isAdmin: true },
      ADMIN_JWT_SECRET,
      { expiresIn: '30d' }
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
      { expiresIn: '30d' }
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
