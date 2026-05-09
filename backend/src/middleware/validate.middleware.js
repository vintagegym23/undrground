'use strict';

const { ValidationError } = require('./errorHandler.middleware');

function validate(schema) {
  return (req, res, next) => {
    const { error } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (!error) return next();

    const fields = {};
    for (const detail of error.details) {
      const key = detail.path.join('.');
      fields[key] = detail.message.replace(/['"]/g, '');
    }
    next(new ValidationError(fields));
  };
}

module.exports = { validate };
