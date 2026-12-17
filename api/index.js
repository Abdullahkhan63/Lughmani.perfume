const { app } = require('../server/index');
const { runMigrations } = require('../server/migrations/setup');

let migrationPromise = null;

function ensureMigrations() {
  if (!migrationPromise) {
    migrationPromise = runMigrations().catch((err) => {
      console.error('Vercel migration warning:', err.message);
      migrationPromise = null;
    });
  }
  return migrationPromise;
}

module.exports = async (req, res) => {
  await ensureMigrations();
  return app(req, res);
};

