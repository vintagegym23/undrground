'use strict';

const { Router } = require('express');
const controller = require('../controllers/status.controller');

const router = Router();

router.get('/:token', controller.check);

module.exports = router;
