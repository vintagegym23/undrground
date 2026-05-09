'use strict';

const bcrypt = require('bcrypt');
const { pool } = require('../config/database');
const tokenService = require('../services/token.service');
const { AuthError } = require('../middleware/errorHandler.middleware');

async function adminLogin(req, res, next) {
  try {
    const { email, password } = req.body;
    const result = await pool.query('SELECT * FROM admins WHERE email = $1', [email]);
    const admin = result.rows[0];

    if (!admin || !(await bcrypt.compare(password, admin.password_hash))) {
      throw new AuthError('Invalid credentials');
    }

    await pool.query('UPDATE admins SET last_login_at = NOW() WHERE id = $1', [admin.id]);

    const token = tokenService.signAdminToken(admin);
    res.json({
      token,
      expiresIn: 28800,
      admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { adminLogin };
