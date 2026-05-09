'use strict';

const rateLimit = require('express-rate-limit');
const config = require('../config');

const globalLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.globalMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'RATE_LIMITED', retryAfter: Math.floor(config.rateLimit.windowMs / 1000) },
});

const applicationLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.applicationsMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'RATE_LIMITED', retryAfter: Math.floor(config.rateLimit.windowMs / 1000) },
});

const authLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.authMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'RATE_LIMITED', retryAfter: Math.floor(config.rateLimit.windowMs / 1000) },
});

module.exports = { globalLimiter, applicationLimiter, authLimiter };
