'use strict';

const applicationService = require('../services/application.service');

async function submit(req, res, next) {
  try {
    const { form, quiz } = req.body;
    const result = await applicationService.submitApplication({ form, quiz });
    res.status(201).json({
      success: true,
      message: "Application received. You'll hear from us via WhatsApp or email.",
      statusToken: result.statusToken,
      applicantId: result.applicantId,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { submit };
