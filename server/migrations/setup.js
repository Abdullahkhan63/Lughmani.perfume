const { getPool, sql } = require('../config/db');
const { runNeonMigrations } = require('./setupNeon');

async function runMigrations() {
  try {
    const pool = await getPool();
    if (pool.isNeon) {
      console.log('🐘 Detected Neon Database (PostgreSQL). Routing to PostgreSQL migrations...');
      return await runNeonMigrations(pool.rawPool);
    }
    console.log('🔄 Running database migrations (MS SQL Server)...');

    // Create Admins table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='Admins' AND xtype='U')
      CREATE TABLE Admins (
        id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(100) NOT NULL,
        email NVARCHAR(150) NOT NULL UNIQUE,
        password NVARCHAR(255) NOT NULL,
        role NVARCHAR(50) DEFAULT 'admin',
        created_at DATETIME DEFAULT GETDATE()
      )
    `);
    console.log('  ✅ Admins table ready');

    // Create Users table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='Users' AND xtype='U')
      CREATE TABLE Users (
        id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(100) NOT NULL,
        email NVARCHAR(150) NOT NULL UNIQUE,
        password NVARCHAR(255) NOT NULL,
        phone NVARCHAR(20),
        address NVARCHAR(500),
        created_at DATETIME DEFAULT GETDATE()
      )
    `);

    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Users' AND COLUMN_NAME='google_id')
      ALTER TABLE Users ADD google_id NVARCHAR(100);
      IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Users' AND COLUMN_NAME='avatar_url')
      ALTER TABLE Users ADD avatar_url NVARCHAR(500);
      IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Users' AND COLUMN_NAME='email_verified')
      ALTER TABLE Users ADD email_verified BIT DEFAULT 0;
      IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Users' AND COLUMN_NAME='auth_provider')
      ALTER TABLE Users ADD auth_provider NVARCHAR(50) DEFAULT 'local';
      IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Users' AND COLUMN_NAME='updated_at')
      ALTER TABLE Users ADD updated_at DATETIME DEFAULT GETDATE();
    `);
    console.log('  ✅ Users table ready');

    // Create Categories table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='Categories' AND xtype='U')
      CREATE TABLE Categories (
        id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(100) NOT NULL,
        description NVARCHAR(500),
        image_url NVARCHAR(500)
      )
    `);
    console.log('  ✅ Categories table ready');

    // Create Products table (with extended fields)
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='Products' AND xtype='U')
      CREATE TABLE Products (
        id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(200) NOT NULL,
        description NVARCHAR(MAX),
        brand NVARCHAR(100),
        fragrance_category NVARCHAR(100),
        scent_notes NVARCHAR(500),
        sku NVARCHAR(100),
        price DECIMAL(10,2) NOT NULL,
        sale_price DECIMAL(10,2),
        image_url NVARCHAR(500),
        image_path NVARCHAR(500),
        category_id INT FOREIGN KEY REFERENCES Categories(id),
        stock INT DEFAULT 0,
        status NVARCHAR(20) DEFAULT 'active',
        featured BIT DEFAULT 0,
        created_at DATETIME DEFAULT GETDATE(),
        updated_at DATETIME DEFAULT GETDATE()
      )
    `);
    console.log('  ✅ Products table ready');

    // Add missing columns to Products if they don't exist (for existing DBs)
    const addColIfNotExists = async (col, def) => {
      await pool.request().query(`
        IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS 
                       WHERE TABLE_NAME='Products' AND COLUMN_NAME='${col}')
        ALTER TABLE Products ADD ${col} ${def}
      `);
    };
    await addColIfNotExists('brand', 'NVARCHAR(100)');
    await addColIfNotExists('fragrance_category', 'NVARCHAR(100)');
    await addColIfNotExists('scent_notes', 'NVARCHAR(500)');
    await addColIfNotExists('sku', 'NVARCHAR(100)');
    await addColIfNotExists('sale_price', 'DECIMAL(10,2)');
    await addColIfNotExists('image_path', 'NVARCHAR(500)');
    await addColIfNotExists('stock', 'INT DEFAULT 0');
    await addColIfNotExists('status', "NVARCHAR(20) DEFAULT 'active'");
    await addColIfNotExists('updated_at', 'DATETIME DEFAULT GETDATE()');
    
    // Backfill defaults for existing rows if NULL
    await pool.request().query(`
      UPDATE Products SET status = 'active' WHERE status IS NULL;
      UPDATE Products SET stock = 25 WHERE stock IS NULL;
      UPDATE Products SET brand = 'Lughmani' WHERE brand IS NULL;
    `);
    console.log('  ✅ Products columns verified and existing rows initialized');

    // Create ProductVariants table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='ProductVariants' AND xtype='U')
      CREATE TABLE ProductVariants (
        id INT IDENTITY(1,1) PRIMARY KEY,
        product_id INT FOREIGN KEY REFERENCES Products(id),
        variant_name NVARCHAR(100) NOT NULL,
        variant_price DECIMAL(10,2) NOT NULL,
        stock INT DEFAULT 0
      )
    `);
    console.log('  ✅ ProductVariants table ready');

    // Create CartItems table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='CartItems' AND xtype='U')
      CREATE TABLE CartItems (
        id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT FOREIGN KEY REFERENCES Users(id),
        product_id INT FOREIGN KEY REFERENCES Products(id),
        variant_id INT FOREIGN KEY REFERENCES ProductVariants(id),
        quantity INT DEFAULT 1
      )
    `);
    console.log('  ✅ CartItems table ready');

    // Create Orders table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='Orders' AND xtype='U')
      CREATE TABLE Orders (
        id INT IDENTITY(1,1) PRIMARY KEY,
        order_number NVARCHAR(50),
        user_id INT FOREIGN KEY REFERENCES Users(id),
        customer_email NVARCHAR(150),
        subtotal DECIMAL(10,2),
        delivery_fee DECIMAL(10,2) DEFAULT 0,
        discount DECIMAL(10,2) DEFAULT 0,
        total DECIMAL(10,2) NOT NULL,
        status NVARCHAR(50) DEFAULT 'pending',
        payment_method NVARCHAR(50) DEFAULT 'cod',
        payment_status NVARCHAR(50) DEFAULT 'pending',
        shipping_name NVARCHAR(100),
        shipping_address NVARCHAR(500),
        shipping_phone NVARCHAR(20),
        notes NVARCHAR(500),
        email_status NVARCHAR(50) DEFAULT 'pending',
        email_sent_at DATETIME,
        email_error NVARCHAR(MAX),
        email_retry_count INT DEFAULT 0,
        created_at DATETIME DEFAULT GETDATE()
      )
    `);

    // Ensure all order columns exist on existing database
    const addOrderColIfNotExists = async (col, def) => {
      await pool.request().query(`
        IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS 
                       WHERE TABLE_NAME='Orders' AND COLUMN_NAME='${col}')
        ALTER TABLE Orders ADD ${col} ${def}
      `);
    };

    await addOrderColIfNotExists('order_number', 'NVARCHAR(50)');
    await addOrderColIfNotExists('customer_email', 'NVARCHAR(150)');
    await addOrderColIfNotExists('subtotal', 'DECIMAL(10,2)');
    await addOrderColIfNotExists('delivery_fee', 'DECIMAL(10,2) DEFAULT 0');
    await addOrderColIfNotExists('discount', 'DECIMAL(10,2) DEFAULT 0');
    await addOrderColIfNotExists('payment_method', "NVARCHAR(50) DEFAULT 'cod'");
    await addOrderColIfNotExists('payment_status', "NVARCHAR(50) DEFAULT 'pending'");
    await addOrderColIfNotExists('notes', 'NVARCHAR(500)');
    await addOrderColIfNotExists('email_status', "NVARCHAR(50) DEFAULT 'pending'");
    await addOrderColIfNotExists('email_sent_at', 'DATETIME');
    await addOrderColIfNotExists('email_error', 'NVARCHAR(MAX)');
    await addOrderColIfNotExists('email_retry_count', 'INT DEFAULT 0');

    // Backfill order_number for existing records if null
    await pool.request().query(`
      UPDATE Orders 
      SET order_number = 'LP-' + RIGHT('000000' + CAST(id AS NVARCHAR(10)), 6)
      WHERE order_number IS NULL;

      UPDATE Orders
      SET subtotal = total
      WHERE subtotal IS NULL;
    `);

    // Indexes for efficient lookups
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name='IX_Orders_order_number' AND object_id = OBJECT_ID('Orders'))
      CREATE NONCLUSTERED INDEX IX_Orders_order_number ON Orders(order_number) WHERE order_number IS NOT NULL;

      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name='IX_Users_google_id' AND object_id = OBJECT_ID('Users'))
      CREATE NONCLUSTERED INDEX IX_Users_google_id ON Users(google_id) WHERE google_id IS NOT NULL;
    `);
    console.log('  ✅ Orders table and indexes ready');

    // Create OrderItems table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='OrderItems' AND xtype='U')
      CREATE TABLE OrderItems (
        id INT IDENTITY(1,1) PRIMARY KEY,
        order_id INT FOREIGN KEY REFERENCES Orders(id),
        product_id INT FOREIGN KEY REFERENCES Products(id),
        variant_id INT FOREIGN KEY REFERENCES ProductVariants(id),
        variant_name NVARCHAR(100),
        quantity INT NOT NULL,
        price DECIMAL(10,2) NOT NULL
      )
    `);

    // Ensure variant_name exists on existing OrderItems table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='OrderItems' AND COLUMN_NAME='variant_name')
      BEGIN
        ALTER TABLE OrderItems ADD variant_name NVARCHAR(100);
      END
    `);

    await pool.request().query(`
      UPDATE oi
      SET oi.variant_name = pv.variant_name
      FROM OrderItems oi
      JOIN ProductVariants pv ON oi.variant_id = pv.id
      WHERE oi.variant_name IS NULL;
    `);
    console.log('  ✅ OrderItems table ready');

    // Seed categories if empty
    const catCount = await pool.request().query('SELECT COUNT(*) as cnt FROM Categories');
    if (catCount.recordset[0].cnt === 0) {
      console.log('🌱 Seeding categories...');
      await pool.request().query(`
        INSERT INTO Categories (name, description) VALUES
        (N'Men''s Fragrances', N'Premium fragrances crafted for the modern gentleman'),
        (N'Women''s Fragrances', N'Elegant and captivating scents for women'),
        (N'Unisex Collection', N'Versatile fragrances that transcend boundaries'),
        (N'Oud Collection', N'Luxurious oud-based perfumes with deep, rich notes'),
        (N'Attar Collection', N'Traditional concentrated perfume oils')
      `);
      console.log('  ✅ Categories seeded');
    }

    // Seed products if empty
    const prodCount = await pool.request().query('SELECT COUNT(*) as cnt FROM Products');
    if (prodCount.recordset[0].cnt === 0) {
      console.log('🌱 Seeding products...');
      await pool.request().query(`
        INSERT INTO Products (name, description, price, image_url, category_id, featured, stock, status, brand, fragrance_category) VALUES
        (N'Royal Oud Noir', N'A majestic blend of rare oud wood, smoky incense, and warm amber. This signature fragrance commands attention with its deep, mysterious character and lingering trail.', 8500.00, '/images/prod-1.jpg', 4, 1, 20, 'active', N'Lughmani', N'Oud'),
        (N'Amber Majesty', N'Rich amber fused with golden saffron and sandalwood. A timeless fragrance that exudes warmth and sophistication, perfect for evening occasions.', 6500.00, '/images/prod-2.jpg', 1, 1, 35, 'active', N'Lughmani', N'Oriental'),
        (N'Rose Élégance', N'Bulgarian rose petals entwined with delicate jasmine and a whisper of musk. A feminine masterpiece that captures the essence of a blooming garden.', 7200.00, '/images/prod-3.jpg', 2, 1, 28, 'active', N'Lughmani', N'Floral'),
        (N'Midnight Musk', N'Dark musk, vetiver, and leather create an intoxicating nocturnal fragrance. Bold yet refined, it is the scent of quiet confidence.', 5800.00, '/images/prod-4.jpg', 1, 1, 42, 'active', N'Lughmani', N'Woody'),
        (N'Saffron Dreams', N'Premium Kashmiri saffron with warm spices and creamy vanilla. An enchanting oriental fragrance that tells a story of luxury.', 9200.00, '/images/prod-5.jpg', 3, 1, 15, 'active', N'Lughmani', N'Oriental'),
        (N'White Oud', N'Ethereal white oud with bergamot and white musk. A lighter, modern take on oud that is both refreshing and deeply captivating.', 7800.00, '/images/prod-6.jpg', 4, 1, 22, 'active', N'Lughmani', N'Oud'),
        (N'Jasmine Nights', N'Intoxicating night-blooming jasmine with ylang-ylang and warm tonka bean. A seductive fragrance for unforgettable evenings.', 6200.00, '/images/prod-7.jpg', 2, 0, 31, 'active', N'Lughmani', N'Floral'),
        (N'Attar Al-Rehab', N'Handcrafted pure attar with notes of rose, sandalwood, and amber. Traditional perfume oil concentrated for lasting impression.', 4500.00, '/images/prod-8.jpg', 5, 1, 50, 'active', N'Lughmani', N'Attar'),
        (N'Velvet Noir', N'Dark chocolate, coffee, and warm vanilla create a gourmand experience. Unapologetically bold and addictively smooth.', 5500.00, '/images/prod-9.jpg', 3, 0, 18, 'active', N'Lughmani', N'Gourmand'),
        (N'Pure Musk Attar', N'Traditional concentrated musk attar oil. A single drop delivers hours of subtle, clean fragrance that blends with your skin.', 3800.00, '/images/prod-10.jpg', 5, 0, 60, 'active', N'Lughmani', N'Attar')
      `);
      console.log('  ✅ Products seeded');

      // Seed variants for each product
      console.log('🌱 Seeding product variants...');
      const products = await pool.request().query('SELECT id, price FROM Products');
      for (const prod of products.recordset) {
        const basePrice = parseFloat(prod.price);
        await pool.request().query(`
          INSERT INTO ProductVariants (product_id, variant_name, variant_price, stock) VALUES
          (${prod.id}, N'30ml', ${(basePrice * 0.5).toFixed(2)}, 50),
          (${prod.id}, N'50ml', ${(basePrice * 0.75).toFixed(2)}, 35),
          (${prod.id}, N'100ml', ${basePrice.toFixed(2)}, 20),
          (${prod.id}, N'200ml', ${(basePrice * 1.6).toFixed(2)}, 10)
        `);
      }
      console.log('  ✅ Product variants seeded');
    }

    // Create ContactMessages table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='ContactMessages' AND xtype='U')
      CREATE TABLE ContactMessages (
        id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(100) NOT NULL,
        email NVARCHAR(150) NOT NULL,
        phone NVARCHAR(30),
        subject NVARCHAR(200),
        message NVARCHAR(MAX) NOT NULL,
        created_at DATETIME DEFAULT GETDATE()
      )
    `);

    // Create CareerApplications table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='CareerApplications' AND xtype='U')
      CREATE TABLE CareerApplications (
        id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(100) NOT NULL,
        email NVARCHAR(150) NOT NULL,
        phone NVARCHAR(30),
        position NVARCHAR(150),
        experience NVARCHAR(100),
        portfolio NVARCHAR(300),
        cover_note NVARCHAR(MAX),
        created_at DATETIME DEFAULT GETDATE()
      )
    `);
    // Create Reviews table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='Reviews' AND xtype='U')
      CREATE TABLE Reviews (
        id INT IDENTITY(1,1) PRIMARY KEY,
        user_name NVARCHAR(100) NOT NULL,
        user_email NVARCHAR(150),
        product_name NVARCHAR(150) NOT NULL,
        rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
        title NVARCHAR(200),
        comment NVARCHAR(MAX) NOT NULL,
        verified_purchase BIT DEFAULT 1,
        created_at DATETIME DEFAULT GETDATE()
      )
    `);

    // Create CustomerFeedback table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='CustomerFeedback' AND xtype='U')
      CREATE TABLE CustomerFeedback (
        id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(100) NOT NULL,
        email NVARCHAR(150) NOT NULL,
        feedback_type NVARCHAR(50) DEFAULT 'general',
        message NVARCHAR(MAX) NOT NULL,
        created_at DATETIME DEFAULT GETDATE()
      )
    `);

    // Seed initial verified customer reviews if empty
    const revCount = await pool.request().query('SELECT COUNT(*) as cnt FROM Reviews');
    if (revCount.recordset[0].cnt === 0) {
      console.log('🌱 Seeding initial customer reviews...');
      await pool.request().query(`
        INSERT INTO Reviews (user_name, user_email, product_name, rating, title, comment, verified_purchase) VALUES
        (N'Hamza Rehman', N'hamza@example.com', N'MONARCH', 5, N'Majestic projection and exceptional longevity', N'MONARCH is easily one of the best fragrances crafted in Pakistan. The amber and oud transition smoothly into a warm vanilla base. Sillage lasts 12+ hours.', 1),
        (N'Aiman Khan', N'aiman@example.com', N'Rose Élégance', 5, N'The finest luxury rose scent', N'Fresh, dewy, and regal. Does not feel synthetic at all. The bottle presentation is stunning, and it arrived in Lahore within 2 days with Cash on Delivery.', 1),
        (N'Bilal Murtaza', N'bilal@example.com', N'Velvet Noir', 5, N'Rich, mysterious, and captivating', N'Perfect for evenings and special occasions. Got countless compliments at an event last night. Premium atomiser with very fine mist.', 1),
        (N'Zainab Fatima', N'zainab@example.com', N'Noor', 5, N'Pure white musk perfection', N'Clean, calming, and deeply comforting scent profile. Safe blind buy for anyone who loves high-end oriental fragrances.', 1)
      `);
      console.log('  ✅ Reviews seeded');
    }

    console.log('  ✅ ContactMessages, Reviews & Feedback tables ready');

    console.log('✅ All migrations complete!');
  } catch (err) {
    console.error('❌ Migration error:', err.message);
    throw err;
  }
}

module.exports = { runMigrations };
