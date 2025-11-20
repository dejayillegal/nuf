const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://postgres:postgres@postgres:5432/romance_opoly' });

async function init() {
  const sql = require('fs').readFileSync(__dirname + '/sql/schema.sql').toString();
  await pool.query(sql);
}
module.exports = { pool, init };
