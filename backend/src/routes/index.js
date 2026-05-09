'use strict';

const { Router } = require('express');
const { pool } = require('../config/database');

const applicationRoutes = require('./application.routes');
const statusRoutes = require('./status.routes');
const authRoutes = require('./auth.routes');
const adminRoutes = require('./admin.routes');

const router = Router();

router.get('/health', async (req, res) => {
  let dbStatus = 'disconnected';
  try {
    await pool.query('SELECT 1');
    dbStatus = 'connected';
  } catch (_) {
    // ignore
  }
  res.json({ status: 'ok', db: dbStatus, uptime: Math.floor(process.uptime()) });
});

router.use('/applications', applicationRoutes);
router.use('/status', statusRoutes);
router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
