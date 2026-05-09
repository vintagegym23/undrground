'use strict';

const tokenService = require('../services/token.service');
const applicantModel = require('../models/applicant.model');

const STATUS_LABELS = {
  pending: 'Under review',
  matched: "You're in!",
  waitlisted: 'On the waitlist',
  rejected: 'Not selected this time',
};

async function check(req, res, next) {
  try {
    const { token } = req.params;
    const payload = tokenService.verifyStatusToken(token);
    const applicant = await applicantModel.findById(payload.sub);
    if (!applicant) {
      return res.status(401).json({ error: 'INVALID_TOKEN' });
    }
    res.json({
      fullName: applicant.full_name,
      status: applicant.status,
      statusLabel: STATUS_LABELS[applicant.status] || applicant.status,
      appliedAt: applicant.created_at,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { check };
