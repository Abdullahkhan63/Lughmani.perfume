const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { isCloudinaryConfigured, uploadToCloudinary, deleteFromCloudinary } = require('../config/cloudinary');
const { getPool } = require('../config/db');

// Ensure local uploads directory exists as fallback (skip on read-only Vercel serverless FS)
const UPLOADS_DIR = path.join(__dirname, '../../public/uploads/products');
if (!process.env.VERCEL) {
  try {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
  } catch (err) {
    console.warn('⚠️ Local uploads dir creation skipped:', err.message);
  }
}

// Memory storage so we have req.file.buffer for Cloudinary streaming or local saving
const memoryStorage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowedExt = /jpeg|jpg|jfif|png|gif|webp|avif|bmp|heic|heif/;
  const extName = allowedExt.test(path.extname(file.originalname || '').toLowerCase());
  const mimeType = String(file.mimetype || '').toLowerCase().startsWith('image/');

  if (extName || mimeType) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed (jpg, png, webp, gif, avif, heic).'));
  }
};

const upload = multer({
  storage: memoryStorage,
  fileFilter,
  limits: { fileSize: 15 * 1024 * 1024 } // 15MB max
});

/**
 * Middleware that processes req.file:
 * - If Cloudinary is configured, uploads directly to Cloudinary and attaches:
 *     req.file.url = secure Cloudinary HTTPS URL
 *     req.file.public_id = Cloudinary public ID
 * - If Cloudinary is not configured, saves to local disk (public/uploads/products) and attaches:
 *     req.file.url = /uploads/products/filename.ext
 *     req.file.path = full disk path
 */
async function processProductImage(req, res, next) {
  if (!req.file) return next();

  try {
    if (isCloudinaryConfigured()) {
      // Upload buffer directly to Cloudinary
      const result = await uploadToCloudinary(req.file.buffer, {
        public_id: `prod-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`
      });

      req.file.url = result.secure_url;
      req.file.path = result.public_id; // Store Cloudinary public_id as image_path for clean tracking & deletion
      req.file.isCloudinary = true;
      next();
    } else {
      const ext = (path.extname(req.file.originalname) || '.jpg').toLowerCase();
      const filename = `img-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;

      // Permanent PostgreSQL storage when running on Neon (survives Render ephemeral disk wipes!)
      const pool = await getPool();
      if (pool && pool.isNeon && pool.rawPool) {
        await pool.rawPool.query(
          `CREATE TABLE IF NOT EXISTS MediaFiles (
            id VARCHAR(80) PRIMARY KEY,
            mime_type VARCHAR(100) NOT NULL,
            data BYTEA NOT NULL,
            size_bytes INT NOT NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
          )`
        );
        await pool.rawPool.query(
          `INSERT INTO MediaFiles (id, mime_type, data, size_bytes) VALUES ($1, $2, $3, $4)`,
          [filename, req.file.mimetype || 'image/jpeg', req.file.buffer, req.file.buffer.length]
        );

        req.file.filename = filename;
        req.file.path = `db-media:${filename}`;
        req.file.url = `/api/media/${filename}`;
        req.file.isCloudinary = false;
        return next();
      }

      // Fallback to local disk (local SQL Server dev only)
      const filePath = path.join(UPLOADS_DIR, filename);
      fs.writeFileSync(filePath, req.file.buffer);

      req.file.filename = filename;
      req.file.path = filePath;
      req.file.url = `/uploads/products/${filename}`;
      req.file.isCloudinary = false;
      next();
    }
  } catch (err) {
    console.error('Image processing error:', err);
    res.status(500).json({ error: 'Failed to process uploaded image: ' + err.message });
  }
}

/**
 * Delete an image safely from Cloudinary or local disk
 * @param {string} pathOrUrlOrPublicId
 */
async function deleteUploadedFile(pathOrUrlOrPublicId) {
  if (!pathOrUrlOrPublicId) return;

  try {
    // Check if Cloudinary image
    const isCloudinary = 
      pathOrUrlOrPublicId.includes('res.cloudinary.com') ||
      pathOrUrlOrPublicId.startsWith('lughmani_perfumes/') ||
      (!pathOrUrlOrPublicId.includes('/') && !pathOrUrlOrPublicId.includes('\\') && pathOrUrlOrPublicId.startsWith('prod-'));

    if (isCloudinary && isCloudinaryConfigured()) {
      await deleteFromCloudinary(pathOrUrlOrPublicId);
      return;
    }

    // Neon PostgreSQL MediaFiles deletion
    if (pathOrUrlOrPublicId.startsWith('db-media:') || pathOrUrlOrPublicId.startsWith('/api/media/')) {
      const mediaId = pathOrUrlOrPublicId.replace(/^db-media:/, '').replace(/^\/api\/media\//, '');
      const pool = await getPool();
      if (pool && pool.isNeon && pool.rawPool && mediaId) {
        await pool.rawPool.query('DELETE FROM MediaFiles WHERE id = $1', [mediaId]);
      }
      return;
    }

    // Local file deletion
    const resolvedPath = path.resolve(pathOrUrlOrPublicId);
    const resolvedUploads = path.resolve(UPLOADS_DIR);
    if (resolvedPath.startsWith(resolvedUploads) && fs.existsSync(resolvedPath)) {
      fs.unlinkSync(resolvedPath);
    }
  } catch (err) {
    console.error('Failed to delete file:', err.message);
  }
}

module.exports = {
  upload,
  processProductImage,
  deleteUploadedFile,
  UPLOADS_DIR
};
