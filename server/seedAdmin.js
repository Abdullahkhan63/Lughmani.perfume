/**
 * Seed Admin Script
 * Run: node server/seedAdmin.js
 * Creates the initial admin account for Lughmani Perfumes admin panel.
 */

require('dotenv').config();
const bcrypt = require('bcryptjs');
const { getPool, sql } = require('./config/db');

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@lughmani.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@Lughmani2024!';
const ADMIN_NAME = process.env.ADMIN_NAME || 'Lughmani Admin';

async function seedAdmin() {
  try {
    console.log('🔌 Connecting to database...');
    const pool = await getPool();

    // Create Admins table if not exists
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

    // Check if admin already exists
    const existing = await pool.request()
      .input('email', sql.NVarChar, ADMIN_EMAIL.toLowerCase().trim())
      .query('SELECT id FROM Admins WHERE email = @email');

    if (existing.recordset.length > 0) {
      console.log(`\n⚠️  Admin with email "${ADMIN_EMAIL}" already exists.`);
      console.log('   To reset password, delete the admin from the database first.\n');
      process.exit(0);
    }

    // Hash password
    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, salt);

    // Insert admin
    await pool.request()
      .input('name', sql.NVarChar, ADMIN_NAME)
      .input('email', sql.NVarChar, ADMIN_EMAIL.toLowerCase().trim())
      .input('password', sql.NVarChar, hashedPassword)
      .query('INSERT INTO Admins (name, email, password) VALUES (@name, @email, @password)');

    console.log('\n✅ Admin account created successfully!');
    console.log(`   Email:    ${ADMIN_EMAIL}`);
    console.log(`   Password: ${ADMIN_PASSWORD}`);
    console.log('\n⚠️  IMPORTANT: Change this password after first login!\n');
    process.exit(0);
  } catch (err) {
    console.error('❌ Failed to seed admin:', err.message);
    process.exit(1);
  }
}

seedAdmin();
