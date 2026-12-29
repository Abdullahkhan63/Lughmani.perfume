const webpush = require('web-push');
const { getPool, sql } = require('../config/db');

let vapidPromise = null;
let tableEnsured = false;

async function ensurePushTable(pool) {
  if (tableEnsured) return;
  try {
    await pool.request().query(`
      CREATE TABLE IF NOT EXISTS AdminPushSubscriptions (
        id SERIAL PRIMARY KEY,
        admin_id INT NULL,
        endpoint TEXT NOT NULL UNIQUE,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        user_agent TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    tableEnsured = true;
  } catch (err) {
    // Fallback if running on MSSQL where IF NOT EXISTS syntax differs
    if (String(err.message || '').toLowerCase().includes('syntax')) {
      tableEnsured = true;
    } else {
      console.error('⚠️ Failed to ensure AdminPushSubscriptions table:', err.message);
    }
  }
}

async function ensureVapidConfigured() {
  if (vapidPromise) return vapidPromise;

  vapidPromise = (async () => {
    const pool = await getPool();
    await ensurePushTable(pool);

    let publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
    let privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
    const subject = (process.env.VAPID_SUBJECT || 'mailto:Lughmaniperfumes@gmail.com').trim();

    if (!publicKey || !privateKey) {
      // Load persisted VAPID keys from SiteSettings so they survive Render restarts
      try {
        const res = await pool.request()
          .input('key', sql.NVarChar, 'vapid_keys')
          .query('SELECT setting_value FROM SiteSettings WHERE setting_key = @key');

        if (res.recordset.length > 0 && res.recordset[0].setting_value) {
          const parsed = JSON.parse(res.recordset[0].setting_value);
          if (parsed.publicKey && parsed.privateKey) {
            publicKey = parsed.publicKey;
            privateKey = parsed.privateKey;
          }
        }
      } catch {
        // Will generate below
      }

      if (!publicKey || !privateKey) {
        const generated = webpush.generateVAPIDKeys();
        publicKey = generated.publicKey;
        privateKey = generated.privateKey;
        const val = JSON.stringify({ publicKey, privateKey });
        try {
          const existing = await pool.request()
            .input('key', sql.NVarChar, 'vapid_keys')
            .query('SELECT setting_key FROM SiteSettings WHERE setting_key = @key');

          if (existing.recordset.length > 0) {
            await pool.request()
              .input('key', sql.NVarChar, 'vapid_keys')
              .input('val', sql.NVarChar, val)
              .query('UPDATE SiteSettings SET setting_value = @val WHERE setting_key = @key');
          } else {
            await pool.request()
              .input('key', sql.NVarChar, 'vapid_keys')
              .input('val', sql.NVarChar, val)
              .query('INSERT INTO SiteSettings (setting_key, setting_value) VALUES (@key, @val)');
          }
          console.log('🔑 Generated & saved VAPID keys for Mobile Push Notifications');
        } catch (saveErr) {
          console.error('⚠️ Could not persist VAPID keys to SiteSettings:', saveErr.message);
        }
      }
    }

    webpush.setVapidDetails(subject, publicKey, privateKey);
    return { publicKey, privateKey };
  })().catch((err) => {
    vapidPromise = null;
    throw err;
  });

  return vapidPromise;
}

async function getPublicVapidKey() {
  const { publicKey } = await ensureVapidConfigured();
  return publicKey;
}

async function savePushSubscription({ adminId = null, subscription, userAgent = '' }) {
  if (!subscription || !subscription.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
    throw new Error('Invalid push subscription payload.');
  }
  await ensureVapidConfigured();
  const pool = await getPool();

  const existing = await pool.request()
    .input('endpoint', sql.NVarChar, subscription.endpoint)
    .query('SELECT id FROM AdminPushSubscriptions WHERE endpoint = @endpoint');

  if (existing.recordset.length > 0) {
    await pool.request()
      .input('endpoint', sql.NVarChar, subscription.endpoint)
      .input('adminId', sql.Int, adminId ? parseInt(adminId, 10) : null)
      .input('p256dh', sql.NVarChar, subscription.keys.p256dh)
      .input('auth', sql.NVarChar, subscription.keys.auth)
      .input('userAgent', sql.NVarChar, String(userAgent || '').slice(0, 300))
      .query(`
        UPDATE AdminPushSubscriptions
        SET admin_id = @adminId, p256dh = @p256dh, auth = @auth, user_agent = @userAgent, updated_at = GETDATE()
        WHERE endpoint = @endpoint
      `);
  } else {
    await pool.request()
      .input('adminId', sql.Int, adminId ? parseInt(adminId, 10) : null)
      .input('endpoint', sql.NVarChar, subscription.endpoint)
      .input('p256dh', sql.NVarChar, subscription.keys.p256dh)
      .input('auth', sql.NVarChar, subscription.keys.auth)
      .input('userAgent', sql.NVarChar, String(userAgent || '').slice(0, 300))
      .query(`
        INSERT INTO AdminPushSubscriptions (admin_id, endpoint, p256dh, auth, user_agent)
        VALUES (@adminId, @endpoint, @p256dh, @auth, @userAgent)
      `);
  }

  return { subscribed: true };
}

async function removePushSubscription(endpoint) {
  if (!endpoint) return;
  const pool = await getPool();
  await ensurePushTable(pool);
  await pool.request()
    .input('endpoint', sql.NVarChar, endpoint)
    .query('DELETE FROM AdminPushSubscriptions WHERE endpoint = @endpoint');
}

async function sendPushToAllAdmins({ title, body, url = '/admin/orders', tag = 'lughmani-order', orderId = null }) {
  try {
    await ensureVapidConfigured();
    const pool = await getPool();
    const res = await pool.request().query('SELECT id, endpoint, p256dh, auth FROM AdminPushSubscriptions');
    const subs = res.recordset || [];
    if (subs.length === 0) return { sent: 0, total: 0 };

    const payload = JSON.stringify({
      title: title || 'New Perfume Order',
      body: body || 'A customer just placed a new order on Lughmani Perfume.',
      url,
      tag,
      orderId,
      icon: '/pwa-icon.svg',
      badge: '/pwa-icon.svg',
      timestamp: Date.now()
    });

    let sent = 0;
    const staleEndpoints = [];

    await Promise.all(
      subs.map(async (row) => {
        const subObj = {
          endpoint: row.endpoint,
          keys: { p256dh: row.p256dh, auth: row.auth }
        };
        try {
          await webpush.sendNotification(subObj, payload, {
            TTL: 86400,
            urgency: 'high'
          });
          sent += 1;
        } catch (err) {
          if (err.statusCode === 404 || err.statusCode === 410) {
            staleEndpoints.push(row.endpoint);
          } else {
            console.error('⚠️ Web Push delivery warning:', err.statusCode || err.message);
          }
        }
      })
    );

    // Clean up expired subscriptions automatically
    for (const ep of staleEndpoints) {
      await removePushSubscription(ep).catch(() => {});
    }

    return { sent, total: subs.length };
  } catch (err) {
    console.error('⚠️ sendPushToAllAdmins error:', err.message);
    return { sent: 0, error: err.message };
  }
}

module.exports = {
  getPublicVapidKey,
  savePushSubscription,
  removePushSubscription,
  sendPushToAllAdmins
};
