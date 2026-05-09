'use strict';

const tokenService = require('../services/token.service');
const { AuthError } = require('./errorHandler.middleware');

function verifyAdminJWT(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AuthError('Missing Authorization header'));
  }
  try {
    const token = authHeader.slice(7);
    const payload = tokenService.verifyAdminToken(token);
    req.admin = payload;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { verifyAdminJWT };
