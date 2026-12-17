const sql = require('mssql/msnodesqlv8');

async function test() {
  try {
    const config = {
      server: 'DESKTOP-A4N6QB4',
      database: 'Lughmani Perfume',
      driver: 'msnodesqlv8',
      options: {
        trustedConnection: true,
      }
    };
    
    // Some versions of mssql use config.driver for the ODBC driver name, or config.options.driver
    
    let pool;
    try {
      pool = await sql.connect({ ...config, options: { ...config.options, driver: 'ODBC Driver 17 for SQL Server' }});
      console.log('Success with driver in options');
    } catch(e) {
      console.error('Failed with driver in options', e.message);
    }

  } catch(e) {
    console.error(e);
  }
}
test();
