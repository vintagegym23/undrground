'use strict';

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : false,
});

const MIGRATIONS_DIR = __dirname;

async function ensureMigrationsTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id         SERIAL PRIMARY KEY,
      filename   VARCHAR(255) NOT NULL UNIQUE,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

async function getAppliedMigrations(client) {
  const result = await client.query('SELECT filename FROM schema_migrations ORDER BY id');
  return new Set(result.rows.map((r) => r.filename));
}

async function runUp() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await ensureMigrationsTable(client);

    const applied = await getAppliedMigrations(client);

    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    let ran = 0;
    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      console.log(`Applying migration: ${file}`);
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
      ran++;
    }

    await client.query('COMMIT');
    console.log(ran === 0 ? 'No new migrations to apply.' : `${ran} migration(s) applied.`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

async function runDown() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await ensureMigrationsTable(client);

    const result = await client.query(
      'SELECT filename FROM schema_migrations ORDER BY id DESC LIMIT 1'
    );
    if (result.rows.length === 0) {
      console.log('No migrations to roll back.');
      await client.query('COMMIT');
      return;
    }

    const last = result.rows[0].filename;
    console.log(`Rolling back migration: ${last} (manual SQL drop required — remove the row)`);
    await client.query('DELETE FROM schema_migrations WHERE filename = $1', [last]);
    await client.query('COMMIT');
    console.log(`Rolled back tracking entry for ${last}. Run the inverse SQL manually if needed.`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Rollback failed:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

const command = process.argv[2];
if (command === 'up') {
  runUp();
} else if (command === 'down') {
  runDown();
} else {
  console.error('Usage: node migrate.js up|down');
  process.exit(1);
}
