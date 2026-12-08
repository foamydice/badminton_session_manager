const { Pool } = require('pg');

// Reads DATABASE_URL from the environment (see .env.example).
function createPool() {
  return new Pool({ connectionString: process.env.DATABASE_URL });
}

module.exports = { createPool };
