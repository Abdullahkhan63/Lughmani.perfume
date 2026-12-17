const cloudinary = require('cloudinary').v2;

// Check if Cloudinary credentials are provided
const isConfigured = Boolean(
  (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) ||
  process.env.CLOUDINARY_URL
);

if (isConfigured) {
  if (process.env.CLOUDINARY_URL) {
    cloudinary.config({
      cloudinary_url: process.env.CLOUDINARY_URL
    });
  } else {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true
    });
  }
  console.log('☁️  Cloudinary storage initialized for image uploads');
} else {
  console.log('ℹ️  Cloudinary not configured yet (will fallback to local disk storage until credentials are provided)');
}

/**
 * Upload a file buffer or path to Cloudinary
 * @param {Buffer|string} fileSource - Buffer from multer memoryStorage, or file path
 * @param {object} options - Custom upload options
 * @returns {Promise<{ secure_url: string, public_id: string }>}
 */
function uploadToCloudinary(fileSource, options = {}) {
  return new Promise((resolve, reject) => {
    if (!isConfigured) {
      return reject(new Error('Cloudinary credentials are not configured in .env'));
    }

    const uploadOptions = {
      folder: 'lughmani_perfumes/products',
      resource_type: 'image',
      format: 'webp',
      transformation: [
        { quality: 'auto:best' },
        { fetch_format: 'auto' }
      ],
      ...options
    };

    if (Buffer.isBuffer(fileSource)) {
      const stream = cloudinary.uploader.upload_stream(uploadOptions, (error, result) => {
        if (error) return reject(error);
        resolve({
          secure_url: result.secure_url,
          public_id: result.public_id,
          width: result.width,
          height: result.height,
          format: result.format
        });
      });
      stream.end(fileSource);
    } else {
      cloudinary.uploader.upload(fileSource, uploadOptions, (error, result) => {
        if (error) return reject(error);
        resolve({
          secure_url: result.secure_url,
          public_id: result.public_id,
          width: result.width,
          height: result.height,
          format: result.format
        });
      });
    }
  });
}

/**
 * Delete an image from Cloudinary by public ID or URL
 * @param {string} publicIdOrUrl
 * @returns {Promise<any>}
 */
async function deleteFromCloudinary(publicIdOrUrl) {
  if (!isConfigured || !publicIdOrUrl) return;

  try {
    let publicId = publicIdOrUrl;
    // If a full URL is passed, extract the public_id
    if (publicIdOrUrl.startsWith('http://') || publicIdOrUrl.startsWith('https://')) {
      const matches = publicIdOrUrl.match(/lughmani_perfumes\/products\/[^./]+/);
      if (matches) {
        publicId = matches[0];
      }
    }

    const result = await cloudinary.uploader.destroy(publicId);
    return result;
  } catch (err) {
    console.error('Failed to delete from Cloudinary:', err.message);
  }
}

module.exports = {
  cloudinary,
  isCloudinaryConfigured: () => isConfigured,
  uploadToCloudinary,
  deleteFromCloudinary
};

