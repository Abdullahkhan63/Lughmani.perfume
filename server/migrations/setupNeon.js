const bcrypt = require('bcryptjs');

/**
 * Runs complete PostgreSQL schema setup on Neon Database
 * @param {import('pg').Pool} pgPool
 */
async function runNeonMigrations(pgPool) {
  console.log('🔄 Running Neon Database (PostgreSQL) migrations...');

  const client = await pgPool.connect();
  try {
    await client.query('BEGIN');

    // 1. Admins Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS Admins (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(150) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(50) DEFAULT 'admin',
        status VARCHAR(30) DEFAULT 'approved',
        approval_token VARCHAR(120),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      ALTER TABLE Admins ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'approved';
      ALTER TABLE Admins ADD COLUMN IF NOT EXISTS approval_token VARCHAR(120);
      UPDATE Admins SET status = 'approved' WHERE status IS NULL;
    `);
    console.log('  ✅ Neon: Admins table ready');

    // 2. Users Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS Users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(150) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        phone VARCHAR(20),
        address VARCHAR(500),
        google_id VARCHAR(100),
        avatar_url VARCHAR(500),
        email_verified BOOLEAN DEFAULT FALSE,
        auth_provider VARCHAR(50) DEFAULT 'local',
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_users_google_id ON Users(google_id);
    `);
    console.log('  ✅ Neon: Users table ready');

    // 3. Categories Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS Categories (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        description VARCHAR(500),
        image_url VARCHAR(500),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      ALTER TABLE Categories ADD COLUMN IF NOT EXISTS image_url VARCHAR(500);
    `);
    console.log('  ✅ Neon: Categories table ready');

    // 4. Products Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS Products (
        id SERIAL PRIMARY KEY,
        name VARCHAR(150) NOT NULL,
        description TEXT,
        brand VARCHAR(100),
        fragrance_category VARCHAR(100),
        scent_notes TEXT,
        sku VARCHAR(50),
        price NUMERIC(10, 2) NOT NULL,
        sale_price NUMERIC(10, 2),
        image_url VARCHAR(500),
        image_path VARCHAR(500),
        category_id INT REFERENCES Categories(id) ON DELETE SET NULL,
        stock INT DEFAULT 0,
        status VARCHAR(50) DEFAULT 'active',
        featured BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      ALTER TABLE Products ADD COLUMN IF NOT EXISTS top_notes TEXT;
      ALTER TABLE Products ADD COLUMN IF NOT EXISTS middle_notes TEXT;
      ALTER TABLE Products ADD COLUMN IF NOT EXISTS base_notes TEXT;
      ALTER TABLE Products ADD COLUMN IF NOT EXISTS shipping_returns TEXT;
      ALTER TABLE Products ADD COLUMN IF NOT EXISTS inspired_by VARCHAR(255);
    `);
    console.log('  ✅ Neon: Products table ready');

    // 5. ProductVariants Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS ProductVariants (
        id SERIAL PRIMARY KEY,
        product_id INT NOT NULL REFERENCES Products(id) ON DELETE CASCADE,
        variant_name VARCHAR(100) NOT NULL,
        variant_price NUMERIC(10, 2) NOT NULL,
        stock INT DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_variants_product_id ON ProductVariants(product_id);
    `);
    console.log('  ✅ Neon: ProductVariants table ready');

    // 6. CartItems Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS CartItems (
        id SERIAL PRIMARY KEY,
        user_id INT REFERENCES Users(id) ON DELETE CASCADE,
        product_id INT REFERENCES Products(id) ON DELETE CASCADE,
        variant_id INT REFERENCES ProductVariants(id) ON DELETE SET NULL,
        quantity INT DEFAULT 1
      );
      CREATE INDEX IF NOT EXISTS idx_cart_user_id ON CartItems(user_id);
    `);
    console.log('  ✅ Neon: CartItems table ready');

    // 7. Orders Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS Orders (
        id SERIAL PRIMARY KEY,
        order_number VARCHAR(50),
        user_id INT REFERENCES Users(id) ON DELETE SET NULL,
        customer_email VARCHAR(150),
        subtotal NUMERIC(10, 2),
        delivery_fee NUMERIC(10, 2) DEFAULT 0,
        discount NUMERIC(10, 2) DEFAULT 0,
        total NUMERIC(10, 2) NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        payment_method VARCHAR(50) DEFAULT 'cod',
        payment_status VARCHAR(50) DEFAULT 'pending',
        shipping_name VARCHAR(100),
        shipping_address VARCHAR(500),
        shipping_phone VARCHAR(20),
        notes VARCHAR(500),
        email_status VARCHAR(50) DEFAULT 'pending',
        email_sent_at TIMESTAMP WITH TIME ZONE,
        email_error TEXT,
        email_retry_count INT DEFAULT 0,
        invoice_number VARCHAR(50),
        courier_name VARCHAR(120),
        tracking_number VARCHAR(120),
        estimated_delivery_date VARCHAR(60),
        status_updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      ALTER TABLE Orders ADD COLUMN IF NOT EXISTS invoice_number VARCHAR(50);
      ALTER TABLE Orders ADD COLUMN IF NOT EXISTS courier_name VARCHAR(120);
      ALTER TABLE Orders ADD COLUMN IF NOT EXISTS tracking_number VARCHAR(120);
      ALTER TABLE Orders ADD COLUMN IF NOT EXISTS estimated_delivery_date VARCHAR(60);
      ALTER TABLE Orders ADD COLUMN IF NOT EXISTS status_updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;
      CREATE INDEX IF NOT EXISTS idx_orders_order_number ON Orders(order_number);
      CREATE INDEX IF NOT EXISTS idx_orders_user_id ON Orders(user_id);
      CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON Orders(customer_email);
    `);
    console.log('  ✅ Neon: Orders table ready');

    // 7b. OrderStatusHistory Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS OrderStatusHistory (
        id SERIAL PRIMARY KEY,
        order_id INT NOT NULL REFERENCES Orders(id) ON DELETE CASCADE,
        status VARCHAR(50) NOT NULL,
        note VARCHAR(500),
        courier_name VARCHAR(120),
        tracking_number VARCHAR(120),
        updated_by VARCHAR(100) DEFAULT 'System',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_order_history_order_id ON OrderStatusHistory(order_id);
    `);
    console.log('  ✅ Neon: OrderStatusHistory table ready');

    // 7c. OrderNotificationLogs Table (Idempotency guard for order event emails)
    await client.query(`
      CREATE TABLE IF NOT EXISTS OrderNotificationLogs (
        id SERIAL PRIMARY KEY,
        order_id INT NOT NULL REFERENCES Orders(id) ON DELETE CASCADE,
        event_key VARCHAR(100) NOT NULL,
        recipient_email VARCHAR(150),
        status VARCHAR(30) DEFAULT 'sent',
        error_message TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(order_id, event_key)
      );
      CREATE INDEX IF NOT EXISTS idx_notif_logs_order_id ON OrderNotificationLogs(order_id);
    `);
    console.log('  ✅ Neon: OrderNotificationLogs table ready');

    // 7d. AdminNotifications Table (Persistent Real-Time Admin Notification Center)
    await client.query(`
      CREATE TABLE IF NOT EXISTS AdminNotifications (
        id SERIAL PRIMARY KEY,
        event_key VARCHAR(120) UNIQUE,
        type VARCHAR(40) NOT NULL DEFAULT 'new_order',
        title VARCHAR(180) NOT NULL,
        message TEXT,
        order_id INT REFERENCES Orders(id) ON DELETE CASCADE,
        order_number VARCHAR(60),
        customer_name VARCHAR(120),
        item_count INT DEFAULT 1,
        order_total NUMERIC(10, 2) DEFAULT 0,
        order_status VARCHAR(50) DEFAULT 'order_placed',
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_admin_notif_created ON AdminNotifications(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_admin_notif_read ON AdminNotifications(is_read);
    `);
    console.log('  ✅ Neon: AdminNotifications table ready');

    // 8. OrderItems Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS OrderItems (
        id SERIAL PRIMARY KEY,
        order_id INT REFERENCES Orders(id) ON DELETE CASCADE,
        product_id INT REFERENCES Products(id) ON DELETE SET NULL,
        variant_id INT REFERENCES ProductVariants(id) ON DELETE SET NULL,
        variant_name VARCHAR(100),
        quantity INT NOT NULL,
        price NUMERIC(10, 2) NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON OrderItems(order_id);
    `);
    console.log('  ✅ Neon: OrderItems table ready');

    // 9. ContactMessages Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS ContactMessages (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(150) NOT NULL,
        phone VARCHAR(30),
        subject VARCHAR(200),
        message TEXT NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('  ✅ Neon: ContactMessages table ready');

    // 9b. CareerApplications Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS CareerApplications (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(150) NOT NULL,
        phone VARCHAR(30),
        position VARCHAR(150),
        experience VARCHAR(100),
        portfolio VARCHAR(300),
        cover_note TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('  ✅ Neon: CareerApplications table ready');

    // 10. Reviews Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS Reviews (
        id SERIAL PRIMARY KEY,
        user_name VARCHAR(100) NOT NULL,
        user_email VARCHAR(150),
        product_name VARCHAR(150) NOT NULL,
        rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
        title VARCHAR(200),
        comment TEXT NOT NULL,
        verified_purchase BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('  ✅ Neon: Reviews table ready');

    // 11. CustomerFeedback Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS CustomerFeedback (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(150) NOT NULL,
        feedback_type VARCHAR(50) DEFAULT 'general',
        message TEXT NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('  ✅ Neon: CustomerFeedback table ready');

    // 12. Settings Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS Settings (
        key VARCHAR(100) PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    // Seed default delivery settings if not present
    await client.query(`
      INSERT INTO Settings (key, value)
      VALUES 
        ('delivery_fee', '250'),
        ('free_delivery_threshold', '3000'),
        ('estimated_delivery_days', '2-4 Business Days'),
        ('delivery_banner_text', 'Cash on Delivery (COD) Nationwide Across Pakistan')
      ON CONFLICT (key) DO NOTHING;
    `);
    console.log('  ✅ Neon: Settings table ready');

    // 13. MediaFiles Table (Permanent binary image storage — survives Render restarts & redeploys)
    await client.query(`
      CREATE TABLE IF NOT EXISTS MediaFiles (
        id VARCHAR(80) PRIMARY KEY,
        mime_type VARCHAR(100) NOT NULL,
        data BYTEA NOT NULL,
        size_bytes INT NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('  ✅ Neon: MediaFiles table ready');

    // 13. Seed Default Admin if empty
    const adminCheck = await client.query('SELECT COUNT(*) FROM Admins');
    if (parseInt(adminCheck.rows[0].count) === 0) {
      console.log('🌱 Neon: Seeding default administrator...');
      const adminPass = process.env.ADMIN_PASSWORD || 'Admin@Lughmani2024!';
      const salt = await bcrypt.genSalt(10);
      const hashed = await bcrypt.hash(adminPass, salt);
      await client.query(`
        INSERT INTO Admins (name, email, password, role)
        VALUES ($1, $2, $3, 'admin')
      `, [process.env.ADMIN_NAME || 'Lughmani Admin', process.env.ADMIN_EMAIL || 'admin@lughmani.com', hashed]);
      console.log('  ✅ Neon: Admin seeded (admin@lughmani.com)');
    }

    // 13. Seed Categories if empty
    const catCheck = await client.query('SELECT COUNT(*) FROM Categories');
    if (parseInt(catCheck.rows[0].count) === 0) {
      console.log('🌱 Neon: Seeding categories...');
      await client.query(`
        INSERT INTO Categories (name, description) VALUES
        ('Men''s Fragrances', 'Premium fragrances crafted for the modern gentleman'),
        ('Women''s Fragrances', 'Elegant and captivating scents for women'),
        ('Unisex Collection', 'Versatile fragrances that transcend boundaries'),
        ('Oud Collection', 'Luxurious oud-based perfumes with deep, rich notes'),
        ('Attar Collection', 'Traditional concentrated perfume oils')
      `);
      console.log('  ✅ Neon: Categories seeded');
    }

    await client.query('COMMIT');
    console.log('✅ All Neon Database migrations complete!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Neon migration failed:', err.message);
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { runNeonMigrations };

