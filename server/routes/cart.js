const express = require('express');
const { getPool, sql } = require('../config/db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// All cart routes require authentication
router.use(authMiddleware);

// Helper: resolve variant for a product (get cheapest variant id if none specified)
async function resolveVariantId(pool, productId, variantId) {
  if (variantId) return variantId;
  const varCheck = await pool.request()
    .input('productId', sql.Int, productId)
    .query('SELECT TOP 1 id FROM ProductVariants WHERE product_id = @productId ORDER BY variant_price');
  return varCheck.recordset.length > 0 ? varCheck.recordset[0].id : null;
}

// Helper: check if cart item exists (NULL-safe variant comparison for PostgreSQL)
async function findExistingCartItem(pool, userId, productId, variantId) {
  if (variantId) {
    const r = await pool.request()
      .input('userId', sql.Int, userId)
      .input('productId', sql.Int, productId)
      .input('variantId', sql.Int, variantId)
      .query('SELECT id, quantity FROM CartItems WHERE user_id = @userId AND product_id = @productId AND variant_id = @variantId');
    return r.recordset[0] || null;
  } else {
    const r = await pool.request()
      .input('userId', sql.Int, userId)
      .input('productId', sql.Int, productId)
      .query('SELECT id, quantity FROM CartItems WHERE user_id = @userId AND product_id = @productId AND variant_id IS NULL');
    return r.recordset[0] || null;
  }
}

// GET /api/cart - Get user's cart items
router.get('/', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('userId', sql.Int, req.user.id)
      .query(`
        SELECT ci.id, ci.quantity, 
               p.id as product_id, p.name as product_name, p.image_url,
               pv.id as variant_id,
               COALESCE(pv.variant_name, 'Standard (100ml)') as variant_name,
               COALESCE(pv.variant_price, p.price) as variant_price
        FROM CartItems ci
        JOIN Products p ON ci.product_id = p.id
        LEFT JOIN ProductVariants pv ON ci.variant_id = pv.id
        WHERE ci.user_id = @userId
        ORDER BY ci.id DESC
      `);

    res.json(result.recordset);
  } catch (err) {
    console.error('Cart fetch error:', err);
    res.status(500).json({ error: 'Server error fetching cart.' });
  }
});

// POST /api/cart - Add item to cart
router.post('/', async (req, res) => {
  try {
    const { product_id, variant_id, quantity = 1 } = req.body;

    if (!product_id) {
      return res.status(400).json({ error: 'Product ID is required.' });
    }

    const pool = await getPool();
    const parsedProductId = parseInt(product_id);
    let parsedVariantId = variant_id ? parseInt(variant_id) : null;
    const parsedQuantity = Math.max(1, parseInt(quantity) || 1);

    // Verify product exists
    const prodCheck = await pool.request()
      .input('productId', sql.Int, parsedProductId)
      .query('SELECT id, price FROM Products WHERE id = @productId');

    if (prodCheck.recordset.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    // Auto-resolve variant if not provided
    parsedVariantId = await resolveVariantId(pool, parsedProductId, parsedVariantId);

    // Check if already in cart (NULL-safe)
    const existing = await findExistingCartItem(pool, req.user.id, parsedProductId, parsedVariantId);

    if (existing) {
      const newQty = existing.quantity + parsedQuantity;
      await pool.request()
        .input('id', sql.Int, existing.id)
        .input('quantity', sql.Int, newQty)
        .query('UPDATE CartItems SET quantity = @quantity WHERE id = @id');
    } else {
      if (parsedVariantId) {
        await pool.request()
          .input('userId', sql.Int, req.user.id)
          .input('productId', sql.Int, parsedProductId)
          .input('variantId', sql.Int, parsedVariantId)
          .input('quantity', sql.Int, parsedQuantity)
          .query('INSERT INTO CartItems (user_id, product_id, variant_id, quantity) VALUES (@userId, @productId, @variantId, @quantity)');
      } else {
        await pool.request()
          .input('userId', sql.Int, req.user.id)
          .input('productId', sql.Int, parsedProductId)
          .input('quantity', sql.Int, parsedQuantity)
          .query('INSERT INTO CartItems (user_id, product_id, quantity) VALUES (@userId, @productId, @quantity)');
      }
    }

    res.json({ message: 'Item added to cart!' });
  } catch (err) {
    console.error('Cart add error:', err);
    res.status(500).json({ error: 'Server error adding to cart.' });
  }
});

// POST /api/cart/sync - Merge guest cart items into database cart upon login
router.post('/sync', async (req, res) => {
  try {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.json({ message: 'No items to sync.' });
    }

    const pool = await getPool();

    for (const item of items) {
      if (!item.product_id) continue;
      const parsedProductId = parseInt(item.product_id);
      let parsedVariantId = item.variant_id ? parseInt(item.variant_id) : null;
      const parsedQuantity = Math.max(1, parseInt(item.quantity) || 1);

      parsedVariantId = await resolveVariantId(pool, parsedProductId, parsedVariantId);

      const existing = await findExistingCartItem(pool, req.user.id, parsedProductId, parsedVariantId);

      if (existing) {
        const newQty = existing.quantity + parsedQuantity;
        await pool.request()
          .input('id', sql.Int, existing.id)
          .input('quantity', sql.Int, newQty)
          .query('UPDATE CartItems SET quantity = @quantity WHERE id = @id');
      } else {
        if (parsedVariantId) {
          await pool.request()
            .input('userId', sql.Int, req.user.id)
            .input('productId', sql.Int, parsedProductId)
            .input('variantId', sql.Int, parsedVariantId)
            .input('quantity', sql.Int, parsedQuantity)
            .query('INSERT INTO CartItems (user_id, product_id, variant_id, quantity) VALUES (@userId, @productId, @variantId, @quantity)');
        } else {
          await pool.request()
            .input('userId', sql.Int, req.user.id)
            .input('productId', sql.Int, parsedProductId)
            .input('quantity', sql.Int, parsedQuantity)
            .query('INSERT INTO CartItems (user_id, product_id, quantity) VALUES (@userId, @productId, @quantity)');
        }
      }
    }

    // Return updated cart
    const updatedCart = await pool.request()
      .input('userId', sql.Int, req.user.id)
      .query(`
        SELECT ci.id, ci.quantity, 
               p.id as product_id, p.name as product_name, p.image_url,
               pv.id as variant_id,
               COALESCE(pv.variant_name, 'Standard (100ml)') as variant_name,
               COALESCE(pv.variant_price, p.price) as variant_price
        FROM CartItems ci
        JOIN Products p ON ci.product_id = p.id
        LEFT JOIN ProductVariants pv ON ci.variant_id = pv.id
        WHERE ci.user_id = @userId
        ORDER BY ci.id DESC
      `);

    res.json({ message: 'Cart synced successfully!', cart: updatedCart.recordset });
  } catch (err) {
    console.error('Cart sync error:', err);
    res.status(500).json({ error: 'Server error syncing cart.' });
  }
});

// PUT /api/cart/:id - Update quantity
router.put('/:id', async (req, res) => {
  try {
    const { quantity } = req.body;

    if (!quantity || quantity < 1) {
      return res.status(400).json({ error: 'Valid quantity required.' });
    }

    const pool = await getPool();
    await pool.request()
      .input('id', sql.Int, parseInt(req.params.id))
      .input('userId', sql.Int, req.user.id)
      .input('quantity', sql.Int, parseInt(quantity))
      .query('UPDATE CartItems SET quantity = @quantity WHERE id = @id AND user_id = @userId');

    res.json({ message: 'Cart updated!' });
  } catch (err) {
    console.error('Cart update error:', err);
    res.status(500).json({ error: 'Server error updating cart.' });
  }
});

// DELETE /api/cart/:id - Remove item
router.delete('/:id', async (req, res) => {
  try {
    const pool = await getPool();
    await pool.request()
      .input('id', sql.Int, parseInt(req.params.id))
      .input('userId', sql.Int, req.user.id)
      .query('DELETE FROM CartItems WHERE id = @id AND user_id = @userId');

    res.json({ message: 'Item removed from cart!' });
  } catch (err) {
    console.error('Cart delete error:', err);
    res.status(500).json({ error: 'Server error removing item.' });
  }
});

module.exports = router;
