'use strict';

const { Router } = require('express');
const { verifyAdminJWT } = require('../middleware/auth.middleware');
const controller = require('../controllers/admin.controller');

const router = Router();

router.use(verifyAdminJWT);

// Applications
router.get('/applications', controller.listApplications);
router.get('/applications/:id', controller.getApplication);
router.patch('/applications/:id/status', controller.updateApplicationStatus);
router.post('/applications/:id/accept', controller.acceptApplication);
router.post('/applications/:id/reject', controller.rejectApplication);

// Events
router.post('/events', controller.createEvent);
router.post('/events/:id/run-matching', controller.runMatching);
router.get('/events/:id/matches', controller.getMatches);
router.post('/events/:id/notify', controller.notifyMatches);

module.exports = router;
