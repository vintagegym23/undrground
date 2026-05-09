'use strict';

const { Router } = require('express');
const { authLimiter } = require('../middleware/rateLimiter.middleware');
const { validate } = require('../middleware/validate.middleware');
const { loginSchema } = require('../validators/auth.validator');
const controller = require('../controllers/auth.controller');

const router = Router();

router.post('/admin/login', authLimiter, validate(loginSchema), controller.adminLogin);

module.exports = router;
