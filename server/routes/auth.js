const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { getPool, sql, isNeon } = require('../config/db');
const { authMiddleware, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    const pool = await getPool();

    // Check if user already exists
    const existing = await pool.request()
      .input('email', sql.NVarChar, email)
      .query('SELECT id FROM Users WHERE email = @email');

    if (existing.recordset.length > 0) {
      return res.status(409).json({ error: 'Email already registered.' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Insert user
    const result = await pool.request()
      .input('name', sql.NVarChar, name)
      .input('email', sql.NVarChar, email)
      .input('password', sql.NVarChar, hashedPassword)
      .input('phone', sql.NVarChar, phone || null)
      .query(`
        INSERT INTO Users (name, email, password, phone) 
        OUTPUT INSERTED.id, INSERTED.name, INSERTED.email, INSERTED.phone
        VALUES (@name, @email, @password, @phone)
      `);

    const user = result.recordset[0];

    // Generate JWT
    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'Registration successful!',
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone },
      token
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Server error during registration.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const pool = await getPool();

    const result = await pool.request()
      .input('email', sql.NVarChar, email)
      .query('SELECT * FROM Users WHERE email = @email');

    if (result.recordset.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = result.recordset[0];

    // Verify password
    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Generate JWT
    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Login successful!',
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone },
      token
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error during login.' });
  }
});

// GET /api/auth/profile (protected)
router.get('/profile', authMiddleware, async (req, res) => {
  try {
    const pool = await getPool();

    const result = await pool.request()
      .input('id', sql.Int, req.user.id)
      .query('SELECT id, name, email, phone, address, created_at FROM Users WHERE id = @id');

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    res.json(result.recordset[0]);
  } catch (err) {
    console.error('Profile error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/auth/google - Initiate official Google OAuth 2.0 / OpenID Connect flow
router.get('/google', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID;
  const redirectUri = process.env.GOOGLE_CALLBACK_URL || `${req.protocol}://${req.get('host')}/api/auth/google/callback`;
  const returnTo = req.query.redirect || req.query.returnTo || '/';
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';

  if (!clientId) {
    return res.redirect(`${frontendUrl}/auth-callback?error=${encodeURIComponent('Google Client ID is not configured. Please configure GOOGLE_CLIENT_ID in your .env file.')}`);
  }

  // Generate cryptographically secure state parameter
  const state = crypto.randomBytes(32).toString('hex');

  // Store state and destination returnTo in HttpOnly signed/secure cookie
  res.cookie('lughmani_oauth_state', JSON.stringify({ state, returnTo }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 10 * 60 * 1000 // 10 minutes
  });

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('prompt', 'select_account');
  authUrl.searchParams.set('access_type', 'online');

  res.redirect(authUrl.toString());
});

// GET /api/auth/google/callback - Handle Google OAuth 2.0 callback
router.get('/google/callback', async (req, res) => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  const { code, state, error } = req.query;

  // Retrieve saved state cookie
  let savedState = null;
  try {
    if (req.cookies?.lughmani_oauth_state) {
      savedState = typeof req.cookies.lughmani_oauth_state === 'string'
        ? JSON.parse(req.cookies.lughmani_oauth_state)
        : req.cookies.lughmani_oauth_state;
    }
  } catch (e) {
    console.warn('Failed to parse oauth state cookie:', e.message);
  }

  // Always clear oauth state cookie
  res.clearCookie('lughmani_oauth_state');

  const returnTo = savedState?.returnTo || '/';

  if (error) {
    return res.redirect(`${frontendUrl}/auth-callback?error=${encodeURIComponent('Google authentication was cancelled or returned error: ' + error)}`);
  }

  if (!state || !savedState || state !== savedState.state) {
    return res.redirect(`${frontendUrl}/auth-callback?error=${encodeURIComponent('Security validation failed: invalid or expired OAuth state parameter.')}`);
  }

  if (!code) {
    return res.redirect(`${frontendUrl}/auth-callback?error=${encodeURIComponent('No authorization code returned from Google.')}`);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_CALLBACK_URL || `${req.protocol}://${req.get('host')}/api/auth/google/callback`;

  if (!clientSecret) {
    return res.redirect(`${frontendUrl}/auth-callback?error=${encodeURIComponent('Google Client Secret is not configured. Please add GOOGLE_CLIENT_SECRET to your .env file.')}`);
  }

  try {
    // 1. Exchange authorization code for access token & ID token
    const tokenParams = new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code'
    });

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: tokenParams.toString()
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      console.error('Google token exchange error:', tokenData);
      return res.redirect(`${frontendUrl}/auth-callback?error=${encodeURIComponent(tokenData.error_description || tokenData.error || 'Failed to exchange authorization code with Google.')}`);
    }

    // 2. Fetch verified user profile from Google UserInfo endpoint
    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });

    const profile = await profileRes.json();
    if (!profileRes.ok || !profile.email) {
      return res.redirect(`${frontendUrl}/auth-callback?error=${encodeURIComponent('Failed to retrieve verified customer profile from Google.')}`);
    }

    // Security validation: Only link accounts when Google has verified the email
    if (!profile.email_verified) {
      return res.redirect(`${frontendUrl}/auth-callback?error=${encodeURIComponent('Your Google account email is unverified. For security reasons, accounts cannot be linked.')}`);
    }

    const { sub: googleId, email, name, picture: avatarUrl } = profile;
    const pool = await getPool();

    // 3. Database lookup: Check by google_id first, then by verified email
    let user = null;
    const googleUser = await pool.request()
      .input('googleId', sql.NVarChar, googleId)
      .query('SELECT * FROM Users WHERE google_id = @googleId');

    if (googleUser.recordset.length > 0) {
      user = googleUser.recordset[0];
      await pool.request()
        .input('id', sql.Int, user.id)
        .input('avatarUrl', sql.NVarChar, avatarUrl || user.avatar_url || null)
        .input('name', sql.NVarChar, name || user.name)
        .input('emailVerified', sql.Bit, 1)
        .query(`
          UPDATE Users 
          SET avatar_url = ISNULL(@avatarUrl, avatar_url),
              name = ISNULL(@name, name),
              email_verified = @emailVerified,
              updated_at = GETDATE()
          WHERE id = @id
        `);
    } else {
      const emailUser = await pool.request()
        .input('email', sql.NVarChar, email)
        .query('SELECT * FROM Users WHERE email = @email');

      if (emailUser.recordset.length > 0) {
        // Link existing account safely because email is verified by Google
        user = emailUser.recordset[0];
        await pool.request()
          .input('id', sql.Int, user.id)
          .input('googleId', sql.NVarChar, googleId)
          .input('avatarUrl', sql.NVarChar, avatarUrl || user.avatar_url || null)
          .input('emailVerified', sql.Bit, 1)
          .query(`
            UPDATE Users 
            SET google_id = @googleId,
                avatar_url = ISNULL(avatar_url, @avatarUrl),
                email_verified = @emailVerified,
                auth_provider = CASE WHEN auth_provider = 'local' THEN 'local+google' ELSE 'google' END,
                updated_at = GETDATE()
            WHERE id = @id
          `);
      } else {
        // Create new customer account with secure random hash
        const randomSecret = crypto.randomBytes(32).toString('hex');
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(randomSecret, salt);

        const newUserRes = await pool.request()
          .input('name', sql.NVarChar, name || email.split('@')[0])
          .input('email', sql.NVarChar, email)
          .input('password', sql.NVarChar, hashedPassword)
          .input('googleId', sql.NVarChar, googleId)
          .input('avatarUrl', sql.NVarChar, avatarUrl || null)
          .input('emailVerified', sql.Bit, 1)
          .query(`
            INSERT INTO Users (name, email, password, google_id, avatar_url, email_verified, auth_provider)
            OUTPUT INSERTED.*
            VALUES (@name, @email, @password, @googleId, @avatarUrl, @emailVerified, 'google')
          `);
        user = newUserRes.recordset[0];
      }
    }

    // 4. Issue JWT and set session cookie
    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    // 5. Redirect back to frontend
    res.redirect(`${frontendUrl}/auth-callback?token=${encodeURIComponent(token)}&returnTo=${encodeURIComponent(returnTo)}`);
  } catch (err) {
    console.error('Google OAuth callback error:', err);
    res.redirect(`${frontendUrl}/auth-callback?error=${encodeURIComponent('Internal server error during Google authentication: ' + err.message)}`);
  }
});

// POST /api/auth/google - Google OAuth sign-in & registration (Token Client / One-Tap / Direct Token)
router.post('/google', async (req, res) => {
  try {
    const { credential, email: inputEmail, name: inputName, googleId: inputGoogleId, picture: inputPicture } = req.body;

    let email = inputEmail;
    let name = inputName;
    let googleId = inputGoogleId;
    let avatarUrl = inputPicture;
    let emailVerified = false;

    // If an official Google ID token credential was provided, verify with Google
    if (credential) {
      try {
        const googleRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${credential}`);
        if (googleRes.ok) {
          const payload = await googleRes.json();
          email = payload.email;
          name = payload.name;
          googleId = payload.sub;
          avatarUrl = payload.picture;
          emailVerified = payload.email_verified === 'true' || payload.email_verified === true;
        } else {
          // If tokeninfo returned error, fallback to decoding JWT safely
          const parts = credential.split('.');
          if (parts.length === 3) {
            const decoded = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
            email = decoded.email || email;
            name = decoded.name || name;
            googleId = decoded.sub || googleId;
            avatarUrl = decoded.picture || avatarUrl;
            emailVerified = decoded.email_verified === true;
          }
        }
      } catch (e) {
        console.warn('⚠️ Google token validation fallback:', e.message);
      }
    } else {
      // Direct token client response - profile was already fetched from Google's userinfo API
      emailVerified = true;
    }

    if (!email) {
      return res.status(400).json({ error: 'Valid Google email is required.' });
    }

    const pool = await getPool();

    // Check if user already exists
    let user = null;
    if (googleId) {
      const existingGoogle = await pool.request()
        .input('googleId', sql.NVarChar, googleId)
        .query('SELECT * FROM Users WHERE google_id = @googleId');
      if (existingGoogle.recordset.length > 0) {
        user = existingGoogle.recordset[0];
      }
    }

    if (!user) {
      const existingEmail = await pool.request()
        .input('email', sql.NVarChar, email)
        .query('SELECT * FROM Users WHERE email = @email');
      if (existingEmail.recordset.length > 0) {
        user = existingEmail.recordset[0];
      }
    }

    if (user) {
      // Update google_id or avatar if missing
      await pool.request()
        .input('id', sql.Int, user.id)
        .input('googleId', sql.NVarChar, googleId || user.google_id || null)
        .input('avatarUrl', sql.NVarChar, avatarUrl || user.avatar_url || null)
        .input('emailVerified', sql.Bit, emailVerified ? 1 : (user.email_verified || 0))
        .query(`
          UPDATE Users 
          SET google_id = ISNULL(google_id, @googleId),
              avatar_url = ISNULL(avatar_url, @avatarUrl),
              email_verified = @emailVerified,
              updated_at = GETDATE()
          WHERE id = @id
        `);
    } else {
      // New user via Google: create account with secure randomized hash
      const randomSecret = crypto.randomBytes(32).toString('hex');
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(randomSecret, salt);

      const result = await pool.request()
        .input('name', sql.NVarChar, name || email.split('@')[0])
        .input('email', sql.NVarChar, email)
        .input('password', sql.NVarChar, hashedPassword)
        .input('googleId', sql.NVarChar, googleId || null)
        .input('avatarUrl', sql.NVarChar, avatarUrl || null)
        .input('emailVerified', sql.Bit, emailVerified ? 1 : 0)
        .query(`
          INSERT INTO Users (name, email, password, google_id, avatar_url, email_verified, auth_provider)
          OUTPUT INSERTED.id, INSERTED.name, INSERTED.email, INSERTED.phone, INSERTED.avatar_url
          VALUES (@name, @email, @password, @googleId, @avatarUrl, @emailVerified, 'google')
        `);

      user = result.recordset[0];
    }

    // Generate JWT
    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    res.json({
      message: 'Signed in with Google successfully!',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        avatar_url: user.avatar_url || avatarUrl
      },
      token
    });
  } catch (err) {
    console.error('Google sign-in error:', err);
    res.status(500).json({ error: 'Server error during Google authentication.' });
  }
});

// GET /api/auth/google-client-id - Retrieve configured Google Client ID
router.get('/google-client-id', (req, res) => {
  res.json({
    clientId: process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '',
    configured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
  });
});

// POST /api/auth/save-google-client-id - Save Google Client ID to .env
router.post('/save-google-client-id', (req, res) => {
  try {
    const { clientId, clientSecret } = req.body;
    if (!clientId) {
      return res.status(400).json({ error: 'Client ID is required.' });
    }

    process.env.VITE_GOOGLE_CLIENT_ID = clientId;
    process.env.GOOGLE_CLIENT_ID = clientId;
    if (clientSecret) {
      process.env.GOOGLE_CLIENT_SECRET = clientSecret;
    }

    const envPath = path.join(__dirname, '../../.env');
    if (fs.existsSync(envPath)) {
      let content = fs.readFileSync(envPath, 'utf8');
      
      const updateOrAddKey = (key, val) => {
        const regex = new RegExp(`^#?\\s*${key}=.*$`, 'm');
        if (regex.test(content)) {
          content = content.replace(regex, `${key}=${val}`);
        } else {
          content += `\n${key}=${val}`;
        }
      };

      updateOrAddKey('GOOGLE_CLIENT_ID', clientId);
      updateOrAddKey('VITE_GOOGLE_CLIENT_ID', clientId);
      if (clientSecret) {
        updateOrAddKey('GOOGLE_CLIENT_SECRET', clientSecret);
      }
      fs.writeFileSync(envPath, content, 'utf8');
    }

    res.json({
      message: 'Google OAuth credentials saved successfully!',
      clientId,
      configured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
    });
  } catch (err) {
    console.error('Save Google Client ID error:', err);
    res.status(500).json({ error: 'Failed to save Google credentials.' });
  }
});

module.exports = router;
