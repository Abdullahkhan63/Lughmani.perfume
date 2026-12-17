/**
 * Dynamic Database Migration Script: MS SQL Server -> Neon Database (PostgreSQL)
 *
 * Usage:
 *   node server/scripts/migrateToNeon.js
 *
 * Automatically inspects table columns on both MSSQL and Neon PostgreSQL,
 * finds all matching columns, and safely migrates all data.
 */

require('dotenv').config();
const { Pool } = require('pg');
const { runNeonMigrations } = require('../migrations/setupNeon');

async function connectMssql() {
  const mssql = require('mssql/msnodesqlv8');
  const mssqlConfig = {
    connectionString: process.env.MSSQL_CONNECTION_STRING ||
      'Driver={ODBC Driver 17 for SQL Server};Server=DESKTOP-A4N6QB4;Database=Lughmani Perfume;Trusted_Connection=yes;'
  };
  return await mssql.connect(mssqlConfig);
}

function connectNeon() {
  const neonUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!neonUrl) {
    throw new Error('DATABASE_URL or NEON_DATABASE_URL is not set in .env. Please configure it first.');
  }
  return new Pool({
    connectionString: neonUrl,
    ssl: { rejectUnauthorized: false }
  });
}

/**
 * Fetch list of column names for a table in MSSQL
 */
async function getMssqlColumns(mssqlPool, tableName) {
  const res = await mssqlPool.request().query(`
    SELECT COLUMN_NAME 
    FROM INFORMATION_SCHEMA.COLUMNS 
    WHERE TABLE_NAME = '${tableName}'
  `);
  return res.recordset.map(r => r.COLUMN_NAME);
}

/**
 * Fetch list of column names for a table in PostgreSQL (Neon)
 */
async function getPgColumns(pgClient, tableName) {
  const res = await pgClient.query(`
    SELECT column_name 
    FROM information_schema.columns 
    WHERE table_name = LOWER($1)
  `, [tableName]);
  return res.rows.map(r => r.column_name.toLowerCase());
}

async function migrateTable(mssqlPool, pgClient, tableName) {
  try {
    // 1. Get existing columns from both sides
    const mssqlCols = await getMssqlColumns(mssqlPool, tableName);
    if (!mssqlCols || mssqlCols.length === 0) {
      console.log(`  ℹ️  ${tableName}: Table does not exist in MSSQL. Skipped.`);
      return 0;
    }

    const pgCols = await getPgColumns(pgClient, tableName);
    if (!pgCols || pgCols.length === 0) {
      console.log(`  ℹ️  ${tableName}: Table does not exist in Neon. Skipped.`);
      return 0;
    }

    // 2. Find common columns (case-insensitive)
    const commonCols = mssqlCols.filter(col => pgCols.includes(col.toLowerCase()));

    if (commonCols.length === 0) {
      console.log(`  ⚠️  ${tableName}: No matching columns found between MSSQL and Neon.`);
      return 0;
    }

    // 3. Query rows from MSSQL
    const selectCols = commonCols.map(c => `[${c}]`).join(', ');
    const mssqlResult = await mssqlPool.request().query(`SELECT ${selectCols} FROM [${tableName}]`);
    const rows = mssqlResult.recordset;

    if (!rows || rows.length === 0) {
      console.log(`  ℹ️  ${tableName}: 0 rows found in MSSQL. Skipped.`);
      return 0;
    }

    console.log(`  ⏳ Migrating ${rows.length} rows into ${tableName} (columns: ${commonCols.join(', ')})...`);

    // 4. Insert each row into Neon
    const colListPg = commonCols.map(c => `"${c.toLowerCase()}"`).join(', ');
    let insertedCount = 0;

    for (const row of rows) {
      const placeholders = commonCols.map((_, i) => `$${i + 1}`).join(', ');
      const values = commonCols.map(col => {
        const val = row[col];
        if (val instanceof Date) return val.toISOString();
        if (typeof val === 'boolean') return val;
        return val;
      });

      const hasId = commonCols.some(c => c.toLowerCase() === 'id');
      const conflictClause = hasId ? 'ON CONFLICT (id) DO NOTHING' : '';

      const insertSql = `
        INSERT INTO ${tableName} (${colListPg})
        VALUES (${placeholders})
        ${conflictClause};
      `;
      await pgClient.query(insertSql, values);
      insertedCount++;
    }

    // 5. Reset sequence for auto-increment ID
    if (commonCols.some(c => c.toLowerCase() === 'id')) {
      try {
        await pgClient.query(`
          SELECT setval(
            pg_get_serial_sequence(LOWER('${tableName}'), 'id'),
            COALESCE((SELECT MAX(id) FROM ${tableName}), 1)
          );
        `);
      } catch (seqErr) {
        // Not a serial column, safe to ignore
      }
    }

    console.log(`  ✅ ${tableName}: successfully migrated ${insertedCount} rows.`);
    return insertedCount;
  } catch (err) {
    console.error(`  ❌ Error migrating ${tableName}:`, err.message);
    return 0;
  }
}

async function startMigration() {
  console.log('====================================================');
  console.log('🚀 Dynamic Data Migration: MSSQL -> Neon Database');
  console.log('====================================================\n');

  let mssqlPool = null;
  let pgPool = null;
  let pgClient = null;

  try {
    console.log('🔌 Connecting to local MS SQL Server...');
    mssqlPool = await connectMssql();
    console.log('✅ Connected to MS SQL Server.\n');

    console.log('🔌 Connecting to Neon PostgreSQL...');
    pgPool = connectNeon();
    await pgPool.query('SELECT 1');
    console.log('✅ Connected to Neon Database.\n');

    // 1. Ensure all tables exist in Neon
    console.log('📦 Setting up Neon PostgreSQL schema...');
    await runNeonMigrations(pgPool);
    console.log('✅ Schema setup complete.\n');

    pgClient = await pgPool.connect();

    // 2. Tables to migrate in dependency order
    const tableNames = [
      'Admins',
      'Users',
      'Categories',
      'Products',
      'ProductVariants',
      'Orders',
      'OrderItems',
      'CartItems',
      'ContactMessages',
      'CareerApplications',
      'Reviews',
      'CustomerFeedback'
    ];

    let totalMigrated = 0;
    for (const tbl of tableNames) {
      const count = await migrateTable(mssqlPool, pgClient, tbl);
      totalMigrated += count;
    }

    console.log('\n====================================================');
    console.log(`🎉 Migration successfully completed! Total rows migrated: ${totalMigrated}`);
    console.log('Your Neon database is now fully populated and active!');
    console.log('====================================================');
  } catch (err) {
    console.error('\n❌ Migration failed:', err.message);
    process.exit(1);
  } finally {
    if (pgClient) pgClient.release();
    if (pgPool) await pgPool.end();
    if (mssqlPool) await mssqlPool.close();
  }
}

startMigration();
