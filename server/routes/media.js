const express = require('express');
const { getPool } = require('../config/db');

const router = express.Router();

// GET /api/media/:id - Serve permanently stored binary images from Neon PostgreSQL
router.get('/:id', async (req, res) => {
  try {
    const mediaId = String(req.params.id || '').trim();
    if (!mediaId || !/^[a-zA-Z0-9._-]+$/.test(mediaId)) {
      return res.status(400).json({ error: 'Invalid media ID.' });
    }

    const pool = await getPool();
    if (!pool.isNeon || !pool.rawPool) {
      return res.status(404).json({ error: 'Media not found.' });
    }

    const result = await pool.rawPool.query(
      'SELECT mime_type, data FROM MediaFiles WHERE id = $1',
      [mediaId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Image not found.' });
    }

    const { mime_type, data } = result.rows[0];
    const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data);

    res.status(200);
    res.setHeader('Content-Type', mime_type || 'image/jpeg');
    res.setHeader('Content-Length', buffer.length);
    // Permanent immutable caching on Vercel CDN + browsers
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.end(buffer);
  } catch (err) {
    console.error('Serve media error:', err.message);
    res.status(500).json({ error: 'Failed to load image.' });
  }
});

module.exports = router;
