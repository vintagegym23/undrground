'use strict';

require('dotenv').config();
const bcrypt = require('bcrypt');
const { pool } = require('../src/config/database');

async function seedAdmin() {
  const email = process.argv[2] || 'admin@undrground.in';
  const password = process.argv[3] || 'changeme123';
  const name = process.argv[4] || 'Admin';

  if (!password || password.length < 6) {
    console.error('Error: Password must be at least 6 characters');
    process.exit(1);
  }

  const client = await pool.connect();
  try {
    const existing = await client.query('SELECT id FROM admins WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      console.log(`Admin with email ${email} already exists.`);
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await client.query(
      `INSERT INTO admins (email, password_hash, name, role)
       VALUES ($1, $2, $3, $4)`,
      [email, passwordHash, name, 'superadmin']
    );
    console.log(`✓ Admin created successfully`);
    console.log(`  Email: ${email}`);
    console.log(`  Name: ${name}`);
    console.log(`  Role: superadmin`);
    console.log(`\nLogin at POST /api/auth/admin/login with:`);
    console.log(`  { "email": "${email}", "password": "${password}" }`);
  } catch (err) {
    console.error('Failed to create admin:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seedAdmin();
