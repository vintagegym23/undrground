'use strict';

const { Router } = require('express');
const { applicationLimiter } = require('../middleware/rateLimiter.middleware');
const { validate } = require('../middleware/validate.middleware');
const { applicationSchema } = require('../validators/application.validator');
const controller = require('../controllers/application.controller');

const router = Router();

router.post('/', applicationLimiter, validate(applicationSchema), controller.submit);

module.exports = router;
