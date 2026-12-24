const fs = require('fs');
const path = require('path');

async function runMigration(pool) {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
}

module.exports = { runMigration };

if (require.main === module) {
  const pool = require('../config/db');
  console.log('Running migration...');
  runMigration(pool)
    .then(() => console.log('Migration complete. Tables are ready.'))
    .catch((err) => {
      console.error('Migration failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
