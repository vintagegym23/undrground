'use strict';

const { DuplicateEmailError } = require('../services/application.service');

class ValidationError extends Error {
  constructor(fields) {
    super('Validation failed');
    this.name = 'ValidationError';
    this.fields = fields;
  }
}

class AuthError extends Error {
  constructor(message = 'Unauthorized') {
    super(message);
    this.name = 'AuthError';
  }
}

class NotFoundError extends Error {
  constructor(message = 'Not found') {
    super(message);
    this.name = 'NotFoundError';
  }
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err.name === 'ValidationError') {
    return res.status(422).json({ error: 'VALIDATION_ERROR', fields: err.fields });
  }
  if (err.name === 'DuplicateEmailError') {
    return res.status(409).json({ error: 'APPLICATION_EXISTS', message: err.message });
  }
  if (err.name === 'AuthError' || err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({ error: 'INVALID_TOKEN', message: err.message });
  }
  if (err.name === 'NotFoundError') {
    return res.status(404).json({ error: 'NOT_FOUND', message: err.message });
  }
  if (err.message && err.message.startsWith('CORS:')) {
    return res.status(403).json({ error: 'CORS_BLOCKED', message: err.message });
  }

  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Something went wrong.' });
}

module.exports = { errorHandler, ValidationError, AuthError, NotFoundError };
