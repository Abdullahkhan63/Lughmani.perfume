const express = require('express');
const path = require('path');
const { getPool, sql } = require('../config/db');
const { adminAuthMiddleware } = require('../middleware/auth');
const { upload, processProductImage, deleteUploadedFile, UPLOADS_DIR } = require('../middleware/upload');

const router = express.Router();

// All admin product routes require admin auth
router.use(adminAuthMiddleware);

// GET /api/admin/products - List with pagination, search, filter
router.get('/', async (req, res) => {
  try {
    const pool = await getPool();
    const { page = 1, limit = 20, search = '', category = '', status = '', featured = '' } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let where = 'WHERE 1=1';
    const request = pool.request();

    if (search) {
      where += ' AND (p.name LIKE @search OR p.brand LIKE @search OR p.sku LIKE @search)';
      request.input('search', sql.NVarChar, `%${search}%`);
    }
    if (category) {
      where += ' AND p.category_id = @category';
      request.input('category', sql.Int, parseInt(category));
    }
    if (status) {
      where += ' AND p.status = @status';
      request.input('status', sql.NVarChar, status);
    }
    if (featured !== '') {
      where += ' AND p.featured = @featured';
      request.input('featured', sql.Bit, featured === 'true' ? 1 : 0);
    }

    request.input('offset', sql.Int, offset);
    request.input('limit', sql.Int, parseInt(limit));

    const result = await request.query(`
      SELECT p.*, c.name as category_name 
      FROM Products p 
      LEFT JOIN Categories c ON p.category_id = c.id
      ${where}
      ORDER BY p.created_at DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `);

    // Count total for pagination
    const countReq = pool.request();
    if (search) countReq.input('search', sql.NVarChar, `%${search}%`);
    if (category) countReq.input('category', sql.Int, parseInt(category));
    if (status) countReq.input('status', sql.NVarChar, status);
    if (featured !== '') countReq.input('featured', sql.Bit, featured === 'true' ? 1 : 0);

    const countResult = await countReq.query(`
      SELECT COUNT(*) as total FROM Products p ${where}
    `);

    res.json({
      products: result.recordset,
      total: countResult.recordset[0].total,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(countResult.recordset[0].total / parseInt(limit))
    });
  } catch (err) {
    console.error('Admin products list error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/admin/products/:id - Single product with variants
router.get('/:id', async (req, res) => {
  try {
    const pool = await getPool();

    const result = await pool.request()
      .input('id', sql.Int, req.params.id)
      .query(`
        SELECT p.*, c.name as category_name 
        FROM Products p 
        LEFT JOIN Categories c ON p.category_id = c.id
        WHERE p.id = @id
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const variantsResult = await pool.request()
      .input('productId', sql.Int, req.params.id)
      .query('SELECT * FROM ProductVariants WHERE product_id = @productId ORDER BY variant_price');

    const product = result.recordset[0];
    product.variants = variantsResult.recordset;

    res.json(product);
  } catch (err) {
    console.error('Admin product detail error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// POST /api/admin/products - Create product with optional image
router.post('/', upload.single('image'), processProductImage, async (req, res) => {
  try {
    const {
      name, description, brand, fragrance_category, scent_notes,
      top_notes, middle_notes, base_notes, shipping_returns, inspired_by, sku,
      price, sale_price, category_id, stock, status, featured,
      variants // JSON string of variant array
    } = req.body;

    if (!name || !price) {
      if (req.file) deleteUploadedFile(req.file.path);
      return res.status(400).json({ error: 'Product name and price are required.' });
    }

    const parsedPrice = parseFloat(price);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      if (req.file) deleteUploadedFile(req.file.path);
      return res.status(400).json({ error: 'Invalid price.' });
    }

    let image_url = null;
    let image_path = null;

    if (req.file) {
      image_path = req.file.path;
      image_url = req.file.url;
    }

    const pool = await getPool();

    const insertResult = await pool.request()
      .input('name', sql.NVarChar, name)
      .input('description', sql.NVarChar, description || null)
      .input('brand', sql.NVarChar, brand || null)
      .input('fragrance_category', sql.NVarChar, fragrance_category || null)
      .input('scent_notes', sql.NVarChar, scent_notes || null)
      .input('top_notes', sql.NVarChar, top_notes || null)
      .input('middle_notes', sql.NVarChar, middle_notes || null)
      .input('base_notes', sql.NVarChar, base_notes || null)
      .input('shipping_returns', sql.NVarChar, shipping_returns !== undefined ? shipping_returns : null)
      .input('inspired_by', sql.NVarChar, inspired_by !== undefined ? inspired_by : null)
      .input('sku', sql.NVarChar, sku || null)
      .input('price', sql.Decimal(10, 2), parsedPrice)
      .input('sale_price', sql.Decimal(10, 2), sale_price ? parseFloat(sale_price) : null)
      .input('image_url', sql.NVarChar, image_url)
      .input('image_path', sql.NVarChar, image_path)
      .input('category_id', sql.Int, category_id ? parseInt(category_id) : null)
      .input('stock', sql.Int, stock ? parseInt(stock) : 0)
      .input('status', sql.NVarChar, status || 'active')
      .input('featured', sql.Bit, featured === 'true' || featured === true ? 1 : 0)
      .query(`
        INSERT INTO Products 
          (name, description, brand, fragrance_category, scent_notes, top_notes, middle_notes, base_notes, shipping_returns, inspired_by, sku, price, sale_price, image_url, image_path, category_id, stock, status, featured)
        OUTPUT INSERTED.id
        VALUES 
          (@name, @description, @brand, @fragrance_category, @scent_notes, @top_notes, @middle_notes, @base_notes, @shipping_returns, @inspired_by, @sku, @price, @sale_price, @image_url, @image_path, @category_id, @stock, @status, @featured)
      `);

    const productId = insertResult.recordset[0].id;

    // Insert variants if provided
    if (variants) {
      try {
        const parsedVariants = JSON.parse(variants);
        for (const v of parsedVariants) {
          if (v.variant_name && v.variant_price) {
            await pool.request()
              .input('product_id', sql.Int, productId)
              .input('variant_name', sql.NVarChar, v.variant_name)
              .input('variant_price', sql.Decimal(10, 2), parseFloat(v.variant_price))
              .input('stock', sql.Int, parseInt(v.stock) || 0)
              .query(`
                INSERT INTO ProductVariants (product_id, variant_name, variant_price, stock)
                VALUES (@product_id, @variant_name, @variant_price, @stock)
              `);
          }
        }
      } catch (e) {
        console.error('Variant parse error:', e.message);
      }
    }

    // Fetch created product
    const created = await pool.request()
      .input('id', sql.Int, productId)
      .query('SELECT p.*, c.name as category_name FROM Products p LEFT JOIN Categories c ON p.category_id = c.id WHERE p.id = @id');

    res.status(201).json({ message: 'Product created successfully!', product: created.recordset[0] });
  } catch (err) {
    if (req.file) deleteUploadedFile(req.file.path);
    console.error('Admin create product error:', err);
    res.status(500).json({ error: 'Server error creating product.' });
  }
});

// PUT /api/admin/products/:id - Update product
router.put('/:id', upload.single('image'), processProductImage, async (req, res) => {
  try {
    const pool = await getPool();
    const productId = parseInt(req.params.id);

    // Get existing product
    const existing = await pool.request()
      .input('id', sql.Int, productId)
      .query('SELECT * FROM Products WHERE id = @id');

    if (existing.recordset.length === 0) {
      if (req.file) deleteUploadedFile(req.file.path);
      return res.status(404).json({ error: 'Product not found.' });
    }

    const existingProduct = existing.recordset[0];

    const {
      name, description, brand, fragrance_category, scent_notes,
      top_notes, middle_notes, base_notes, shipping_returns, inspired_by, sku,
      price, sale_price, category_id, stock, status, featured,
      remove_image
    } = req.body;

    let image_url = existingProduct.image_url;
    let image_path = existingProduct.image_path;

    // Handle image replacement
    if (req.file) {
      // Delete old image if it was an upload
      if (existingProduct.image_path || existingProduct.image_url) {
        deleteUploadedFile(existingProduct.image_path || existingProduct.image_url);
      }
      image_path = req.file.path;
      image_url = req.file.url;
    } else if (remove_image === 'true' || remove_image === true) {
      if (existingProduct.image_path || existingProduct.image_url) {
        deleteUploadedFile(existingProduct.image_path || existingProduct.image_url);
      }
      image_url = null;
      image_path = null;
    }

    await pool.request()
      .input('id', sql.Int, productId)
      .input('name', sql.NVarChar, name || existingProduct.name)
      .input('description', sql.NVarChar, description !== undefined ? (description || null) : existingProduct.description)
      .input('brand', sql.NVarChar, brand !== undefined ? brand : existingProduct.brand)
      .input('fragrance_category', sql.NVarChar, fragrance_category !== undefined ? fragrance_category : existingProduct.fragrance_category)
      .input('scent_notes', sql.NVarChar, scent_notes !== undefined ? (scent_notes || null) : existingProduct.scent_notes)
      .input('top_notes', sql.NVarChar, top_notes !== undefined ? (top_notes || null) : existingProduct.top_notes)
      .input('middle_notes', sql.NVarChar, middle_notes !== undefined ? (middle_notes || null) : existingProduct.middle_notes)
      .input('base_notes', sql.NVarChar, base_notes !== undefined ? (base_notes || null) : existingProduct.base_notes)
      .input('shipping_returns', sql.NVarChar, shipping_returns !== undefined ? shipping_returns : existingProduct.shipping_returns)
      .input('inspired_by', sql.NVarChar, inspired_by !== undefined ? inspired_by : existingProduct.inspired_by)
      .input('sku', sql.NVarChar, sku !== undefined ? sku : existingProduct.sku)
      .input('price', sql.Decimal(10, 2), price ? parseFloat(price) : existingProduct.price)
      .input('sale_price', sql.Decimal(10, 2), sale_price !== undefined ? (sale_price ? parseFloat(sale_price) : null) : existingProduct.sale_price)
      .input('image_url', sql.NVarChar, image_url)
      .input('image_path', sql.NVarChar, image_path)
      .input('category_id', sql.Int, category_id ? parseInt(category_id) : existingProduct.category_id)
      .input('stock', sql.Int, stock !== undefined ? parseInt(stock) : existingProduct.stock)
      .input('status', sql.NVarChar, status || existingProduct.status)
      .input('featured', sql.Bit, featured !== undefined ? (featured === 'true' || featured === true ? 1 : 0) : existingProduct.featured)
      .query(`
        UPDATE Products SET
          name = @name, description = @description, brand = @brand,
          fragrance_category = @fragrance_category, scent_notes = @scent_notes,
          top_notes = @top_notes, middle_notes = @middle_notes, base_notes = @base_notes,
          shipping_returns = @shipping_returns, inspired_by = @inspired_by, sku = @sku,
          price = @price, sale_price = @sale_price,
          image_url = @image_url, image_path = @image_path,
          category_id = @category_id, stock = @stock, status = @status, featured = @featured,
          updated_at = GETDATE()
        WHERE id = @id
      `);

    const updated = await pool.request()
      .input('id', sql.Int, productId)
      .query('SELECT p.*, c.name as category_name FROM Products p LEFT JOIN Categories c ON p.category_id = c.id WHERE p.id = @id');

    res.json({ message: 'Product updated successfully!', product: updated.recordset[0] });
  } catch (err) {
    if (req.file) deleteUploadedFile(req.file.path);
    console.error('Admin update product error:', err);
    res.status(500).json({ error: 'Server error updating product.' });
  }
});

// DELETE /api/admin/products/:id - Delete product
router.delete('/:id', async (req, res) => {
  try {
    const pool = await getPool();
    const productId = parseInt(req.params.id);

    // Get product to clean up image
    const existing = await pool.request()
      .input('id', sql.Int, productId)
      .query('SELECT * FROM Products WHERE id = @id');

    if (existing.recordset.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const product = existing.recordset[0];

    // Delete order items first (to avoid FK constraint)
    await pool.request()
      .input('productId', sql.Int, productId)
      .query('DELETE FROM OrderItems WHERE product_id = @productId');

    // Delete cart items
    await pool.request()
      .input('productId', sql.Int, productId)
      .query('DELETE FROM CartItems WHERE product_id = @productId');

    // Delete variants
    await pool.request()
      .input('productId', sql.Int, productId)
      .query('DELETE FROM ProductVariants WHERE product_id = @productId');

    // Delete product
    await pool.request()
      .input('id', sql.Int, productId)
      .query('DELETE FROM Products WHERE id = @id');

    // Clean up image (local or Cloudinary)
    if (product.image_path || product.image_url) {
      deleteUploadedFile(product.image_path || product.image_url);
    }

    res.json({ message: 'Product deleted successfully.' });
  } catch (err) {
    console.error('Admin delete product error:', err);
    res.status(500).json({ error: 'Server error deleting product.' });
  }
});

// ─── Variants ───

// POST /api/admin/products/:id/variants
router.post('/:id/variants', async (req, res) => {
  try {
    const pool = await getPool();
    const { variant_name, variant_price, stock } = req.body;
    const productId = parseInt(req.params.id);

    if (!variant_name || variant_price === undefined || variant_price === '') {
      return res.status(400).json({ error: 'Variant name and price are required.' });
    }

    const checkProduct = await pool.request()
      .input('id', sql.Int, productId)
      .query('SELECT id FROM Products WHERE id = @id');

    if (checkProduct.recordset.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const parsedPrice = parseFloat(variant_price);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      return res.status(400).json({ error: 'Invalid variant price.' });
    }

    const result = await pool.request()
      .input('product_id', sql.Int, productId)
      .input('variant_name', sql.NVarChar, String(variant_name).trim())
      .input('variant_price', sql.Decimal(10, 2), parsedPrice)
      .input('stock', sql.Int, parseInt(stock) || 0)
      .query(`
        INSERT INTO ProductVariants (product_id, variant_name, variant_price, stock)
        OUTPUT INSERTED.*
        VALUES (@product_id, @variant_name, @variant_price, @stock)
      `);

    res.status(201).json({ message: 'Variant added.', variant: result.recordset[0] });
  } catch (err) {
    console.error('Add variant error:', err);
    res.status(500).json({ error: 'Server error adding variant: ' + err.message });
  }
});

// PUT /api/admin/products/:id/variants/:variantId
router.put('/:id/variants/:variantId', async (req, res) => {
  try {
    const pool = await getPool();
    const { variant_name, variant_price, stock } = req.body;
    const variantId = parseInt(req.params.variantId);
    const productId = parseInt(req.params.id);

    if (!variant_name || variant_price === undefined || variant_price === '') {
      return res.status(400).json({ error: 'Variant name and price are required.' });
    }

    const parsedPrice = parseFloat(variant_price);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      return res.status(400).json({ error: 'Invalid variant price.' });
    }

    const result = await pool.request()
      .input('id', sql.Int, variantId)
      .input('product_id', sql.Int, productId)
      .input('variant_name', sql.NVarChar, String(variant_name).trim())
      .input('variant_price', sql.Decimal(10, 2), parsedPrice)
      .input('stock', sql.Int, parseInt(stock) || 0)
      .query(`
        UPDATE ProductVariants SET
          variant_name = @variant_name, variant_price = @variant_price, stock = @stock
        OUTPUT INSERTED.*
        WHERE id = @id AND product_id = @product_id
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Variant not found.' });
    }

    res.json({ message: 'Variant updated.', variant: result.recordset[0] });
  } catch (err) {
    console.error('Update variant error:', err);
    res.status(500).json({ error: 'Server error updating variant.' });
  }
});

// DELETE /api/admin/products/:id/variants/:variantId
router.delete('/:id/variants/:variantId', async (req, res) => {
  try {
    const pool = await getPool();
    const variantId = parseInt(req.params.variantId);
    const productId = parseInt(req.params.id);

    // 1. Preserve variant_name in OrderItems before unlinking (PostgreSQL & SQL Server compatible)
    const varLookup = await pool.request()
      .input('id', sql.Int, variantId)
      .query('SELECT variant_name FROM ProductVariants WHERE id = @id');

    if (varLookup.recordset.length > 0 && varLookup.recordset[0].variant_name) {
      await pool.request()
        .input('variantId', sql.Int, variantId)
        .input('variantName', sql.NVarChar, varLookup.recordset[0].variant_name)
        .query(`
          UPDATE OrderItems
          SET variant_name = @variantName
          WHERE variant_id = @variantId AND (variant_name IS NULL OR variant_name = '')
        `);
    }

    // 2. Unlink variant from OrderItems (set variant_id = NULL) so historical orders are preserved without FK conflicts
    await pool.request()
      .input('variantId', sql.Int, variantId)
      .query('UPDATE OrderItems SET variant_id = NULL WHERE variant_id = @variantId');

    // 3. Remove this variant from any shopping carts
    await pool.request()
      .input('variantId', sql.Int, variantId)
      .query('DELETE FROM CartItems WHERE variant_id = @variantId');

    // 4. Delete the variant from ProductVariants
    const deleteResult = await pool.request()
      .input('id', sql.Int, variantId)
      .input('product_id', sql.Int, productId)
      .query('DELETE FROM ProductVariants WHERE id = @id AND product_id = @product_id');

    res.json({ message: 'Variant deleted successfully.' });
  } catch (err) {
    console.error('Delete variant error:', err);
    res.status(500).json({ error: 'Server error deleting variant: ' + err.message });
  }
});

module.exports = router;
