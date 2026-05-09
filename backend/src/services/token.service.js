'use strict';

const jwt = require('jsonwebtoken');
const config = require('../config');

function signStatusToken(applicantId) {
  return jwt.sign(
    { sub: applicantId, purpose: 'status_check' },
    config.jwt.statusSecret,
    { expiresIn: config.jwt.statusExpiresIn }
  );
}

function verifyStatusToken(token) {
  const payload = jwt.verify(token, config.jwt.statusSecret);
  if (payload.purpose !== 'status_check') throw new Error('Invalid token purpose');
  return payload;
}

function signAdminToken(admin) {
  return jwt.sign(
    { sub: admin.id, role: admin.role, purpose: 'admin_access' },
    config.jwt.adminSecret,
    { expiresIn: config.jwt.adminExpiresIn }
  );
}

function verifyAdminToken(token) {
  const payload = jwt.verify(token, config.jwt.adminSecret);
  if (payload.purpose !== 'admin_access') throw new Error('Invalid token purpose');
  return payload;
}

module.exports = { signStatusToken, verifyStatusToken, signAdminToken, verifyAdminToken };
