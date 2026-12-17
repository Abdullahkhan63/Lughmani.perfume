const { Pool } = require('pg');

/**
 * Transforms an MSSQL T-SQL query string and parameter map into a standard PostgreSQL query and values array
 * @param {string} sqlText - T-SQL query string
 * @param {Record<string, any>} inputs - Map of parameter names to values
 * @returns {{ text: string, values: any[] }}
 */
function transformMssqlToPostgres(sqlText, inputs = {}) {
  let text = sqlText;

  // 1. ISNULL -> COALESCE
  text = text.replace(/\bISNULL\s*\(/gi, 'COALESCE(');

  // 2. GETDATE() -> CURRENT_TIMESTAMP
  text = text.replace(/\bGETDATE\(\)/gi, 'CURRENT_TIMESTAMP');

  // 3. DATEADD(MONTH, -X, GETDATE()) -> interval
  text = text.replace(/DATEADD\s*\(\s*MONTH\s*,\s*-\s*(\d+)\s*,\s*GETDATE\(\)\s*\)/gi, "CURRENT_TIMESTAMP - INTERVAL '$1 month'");
  text = text.replace(/DATEADD\s*\(\s*MONTH\s*,\s*-\s*(\d+)\s*,\s*CURRENT_TIMESTAMP\s*\)/gi, "CURRENT_TIMESTAMP - INTERVAL '$1 month'");

  // 4. YEAR(col) and MONTH(col)
  text = text.replace(/\bYEAR\s*\(\s*([^)]+)\s*\)/gi, 'EXTRACT(YEAR FROM $1)::integer');
  text = text.replace(/\bMONTH\s*\(\s*([^)]+)\s*\)/gi, 'EXTRACT(MONTH FROM $1)::integer');

  // 5. OUTPUT INSERTED.col1, INSERTED.col2, ... or OUTPUT INSERTED.* -> RETURNING *
  // Always use RETURNING * to safely handle both single-col and multi-col OUTPUT patterns
  let returningClause = '';
  if (/OUTPUT\s+INSERTED\./i.test(text)) {
    returningClause = ' RETURNING *';
    // Remove the entire OUTPUT INSERTED ... clause up to VALUES / WHERE / end-of-string
    text = text.replace(/\s*OUTPUT\s+INSERTED\.[\s\S]*?(?=\s*VALUES\b|\s*WHERE\b|$)/i, '');
    // Clean up extra whitespace artifacts
    text = text.replace(/\s{2,}/g, ' ').trim();
  }

  // 6. OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY -> LIMIT $n OFFSET $m
  text = text.replace(/OFFSET\s+(@\w+|\d+)\s+ROWS\s+FETCH\s+NEXT\s+(@\w+|\d+)\s+ROWS\s+ONLY/gi, 'LIMIT $2 OFFSET $1');

  // 7. SELECT TOP N -> SELECT ... LIMIT N (top-level only)
  const topMatch = text.match(/^\s*SELECT\s+TOP\s+(\d+)\s+/i);
  if (topMatch) {
    const limitNum = topMatch[1];
    text = text.replace(/^\s*SELECT\s+TOP\s+\d+\s+/i, 'SELECT ');
    if (!/\bLIMIT\b/i.test(text)) {
      text += ` LIMIT ${limitNum}`;
    }
  }

  // 8. T-SQL String literal prefix N'string' -> 'string'
  text = text.replace(/\bN'([^']*)'/g, "'$1'");

  // Append RETURNING clause at the end (before trailing semicolon if any)
  if (returningClause) {
    text = text.trim();
    if (text.endsWith(';')) {
      text = text.slice(0, -1) + returningClause + ';';
    } else {
      text = text + returningClause;
    }
  }

  // 9. Map @paramName -> $1, $2, ...
  const values = [];
  const paramMap = new Map();

  text = text.replace(/@([a-zA-Z0-9_]+)/g, (fullMatch, paramName) => {
    if (!paramMap.has(paramName)) {
      const val = inputs[paramName] !== undefined ? inputs[paramName] : null;
      values.push(val);
      paramMap.set(paramName, values.length);
    }
    return `$${paramMap.get(paramName)}`;
  });

  return { text, values };
}

/**
 * Creates a Request Builder for PostgreSQL that mimics MSSQL's pool.request() API
 */
class PostgresRequestAdapter {
  constructor(pool) {
    this.pool = pool;
    this.inputs = {};
  }

  input(name, typeOrValue, maybeValue) {
    let val = maybeValue !== undefined ? maybeValue : typeOrValue;
    const type = maybeValue !== undefined ? typeOrValue : null;

    if (type === 'Bit') {
      // Convert integer 1/0 to boolean true/false for PostgreSQL BOOLEAN columns
      val = val === 1 || val === true ? true : false;
    } else if (type === 'Decimal' || type === 'Numeric' || type === 'Money' || type === 'SmallMoney' || type === 'Float') {
      // Ensure numeric types are JS numbers so pg driver can infer type correctly
      if (val !== null && val !== undefined) val = parseFloat(val);
    } else if (type === 'Int' || type === 'BigInt' || type === 'SmallInt' || type === 'TinyInt') {
      // Ensure integer types are JS integers
      if (val !== null && val !== undefined) val = parseInt(val, 10);
    }

    this.inputs[name] = val;
    return this;
  }

  async query(command) {
    // If query has multiple statements separated by semicolons (e.g. multiple INSERT/UPDATEs)
    const rawStatements = command
      .split(';')
      .map(s => s.trim())
      .filter(Boolean);

    if (rawStatements.length > 1) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        let lastResult = { rows: [], rowCount: 0 };
        for (const rawStmt of rawStatements) {
          const { text, values } = transformMssqlToPostgres(rawStmt, this.inputs);
          lastResult = await client.query(text, values);
        }
        await client.query('COMMIT');
        return {
          recordset: lastResult.rows || [],
          recordsets: [lastResult.rows || []],
          rowsAffected: [lastResult.rowCount || 0]
        };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    // Single statement execution
    const { text, values } = transformMssqlToPostgres(command, this.inputs);
    const res = await this.pool.query(text, values);
    return {
      recordset: res.rows || [],
      recordsets: [res.rows || []],
      rowsAffected: [res.rowCount || 0]
    };
  }
}

/**
 * Creates a Neon PostgreSQL Pool wrapper that conforms to mssql pool interface
 */
function createNeonPool(connectionString) {
  const pgPool = new Pool({
    connectionString,
    ssl: {
      rejectUnauthorized: false
    },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
  });

  return {
    isNeon: true,
    rawPool: pgPool,
    request: () => new PostgresRequestAdapter(pgPool),
    query: async (sqlText) => {
      const { text, values } = transformMssqlToPostgres(sqlText, {});
      const res = await pgPool.query(text, values);
      return {
        recordset: res.rows || [],
        recordsets: [res.rows || []],
        rowsAffected: [res.rowCount || 0]
      };
    },
    close: () => pgPool.end()
  };
}

module.exports = {
  createNeonPool,
  transformMssqlToPostgres,
  PostgresRequestAdapter
};
