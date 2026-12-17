const sql = require('mssql/msnodesqlv8');

async function test() {
  try {
    const connStr = 'Driver={ODBC Driver 17 for SQL Server};Server=DESKTOP-A4N6QB4;Database=Lughmani Perfume;Trusted_Connection=yes;';
    
    const pool = await sql.connect(connStr);
    console.log('Success with string!');
  } catch(e) {
    console.error('Failed with string', e.message);
  }
}
test();
