const { createNeonPool } = require('./postgresAdapter');

// MSSQL type stubs for cross-database compatibility
const sqlTypes = {
  Int: 'Int',
  BigInt: 'BigInt',
  SmallInt: 'SmallInt',
  TinyInt: 'TinyInt',
  Bit: 'Bit',
  Float: 'Float',
  Decimal: (precision, scale) => 'Decimal',
  Numeric: (precision, scale) => 'Numeric',
  Money: 'Money',
  SmallMoney: 'SmallMoney',
  Char: (length) => 'Char',
  VarChar: (length) => 'VarChar',
  Text: 'Text',
  NChar: (length) => 'NChar',
  NVarChar: (length) => 'NVarChar',
  NText: 'NText',
  Date: 'Date',
  DateTime: 'DateTime',
  DateTime2: 'DateTime2',
  Time: 'Time'
};

let pool = null;
let currentDbDriver = 'unknown';

async function getPool() {
  if (pool) return pool;

  // 1. Check for Neon PostgreSQL connection string (DATABASE_URL or NEON_DATABASE_URL)
  const neonUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;

  if (neonUrl && (neonUrl.startsWith('postgres://') || neonUrl.startsWith('postgresql://'))) {
    try {
      console.log('🐘 Initializing Neon Database connection (Serverless PostgreSQL)...');
      const neonPool = createNeonPool(neonUrl);
      // Run sanity test
      await neonPool.query('SELECT 1 as test');
      pool = neonPool;
      currentDbDriver = 'neon';
      console.log('✅ Connected to Neon Database (Serverless PostgreSQL)');
      return pool;
    } catch (err) {
      console.error('❌ Failed connecting to Neon Database:', err.message);
      console.log('⚠️  Falling back to local MS SQL Server if available...');
    }
  }

  // 2. Fallback to local Microsoft SQL Server
  try {
    const mssql = require('mssql/msnodesqlv8');
    const mssqlConfig = {
      connectionString: process.env.MSSQL_CONNECTION_STRING || 
        'Driver={ODBC Driver 17 for SQL Server};Server=DESKTOP-A4N6QB4;Database=Lughmani Perfume;Trusted_Connection=yes;'
    };
    pool = await mssql.connect(mssqlConfig);
    currentDbDriver = 'mssql';
    console.log('✅ Connected to local SQL Server (Windows Auth via msnodesqlv8)');
    return pool;
  } catch (err) {
    console.error('❌ Database connection failed:', err.message);
    throw err;
  }
}

module.exports = {
  getPool,
  sql: sqlTypes,
  isNeon: () => currentDbDriver === 'neon',
  getDriver: () => currentDbDriver
};
