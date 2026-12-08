// Creates the tables. Run once with: npm run db:init
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { createPool } = require('./db');

async function main() {
  const pool = createPool();
  const sql = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
  await pool.query(sql);
  await pool.end();
  console.log('Database tables created.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
