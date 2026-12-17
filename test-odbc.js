const sql = require('msnodesqlv8');

const connStr = 'Driver={ODBC Driver 17 for SQL Server};Server=DESKTOP-A4N6QB4;Database=master;Trusted_Connection=yes;';

sql.query(connStr, "SELECT @@VERSION", (err, rows) => {
  if (err) {
    console.error("Error with Driver 17:", err);
  } else {
    console.log("Success with Driver 17:", rows);
  }
});

const connStr2 = 'Driver={SQL Server Native Client 11.0};Server=DESKTOP-A4N6QB4;Database=master;Trusted_Connection=yes;';
sql.query(connStr2, "SELECT @@VERSION", (err, rows) => {
  if (err) {
    console.error("Error with Native 11.0:", err);
  } else {
    console.log("Success with Native 11.0:", rows);
  }
});

const connStr3 = 'server=DESKTOP-A4N6QB4;Database=master;Trusted_Connection=yes;Driver={SQL Server}';
sql.query(connStr3, "SELECT @@VERSION", (err, rows) => {
  if (err) {
    console.error("Error with SQL Server:", err);
  } else {
    console.log("Success with SQL Server:", rows);
  }
});
