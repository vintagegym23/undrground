'use strict';

const { pool } = require('../config/database');
const applicantModel = require('../models/applicant.model');
const quizModel = require('../models/quiz.model');
const personalityService = require('./personality.service');
const tokenService = require('./token.service');
const notificationModel = require('../models/notification.model');
const notificationService = require('./notification.service');

class DuplicateEmailError extends Error {
  constructor() {
    super('An application with this email already exists.');
    this.name = 'DuplicateEmailError';
  }
}

async function submitApplication({ form, quiz }) {
  const existing = await applicantModel.findByEmail(form.email);
  if (existing) throw new DuplicateEmailError();

  const personalityVector = personalityService.buildPersonalityVector(quiz);
  const statusToken = tokenService.signStatusToken('__placeholder__');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const applicant = await applicantModel.create({
      fullName: form.fullName,
      age: parseInt(form.age, 10),
      gender: form.gender,
      email: form.email,
      profession: form.profession,
      phone: form.phone,
      socialProfile: form.socialProfile,
      statusToken: '__temp__',
      personalityVector,
    });

    // Re-sign status token with actual applicant id
    const realToken = tokenService.signStatusToken(applicant.id);
    await client.query(
      'UPDATE applicants SET status_token = $1 WHERE id = $2',
      [realToken, applicant.id]
    );

    await quizModel.create({ applicantId: applicant.id, quiz }, client);

    const emailPayload = notificationService.buildApplicationReceivedEmail(
      { full_name: form.fullName, email: form.email },
      realToken
    );
    await notificationModel.enqueue({
      applicantId: applicant.id,
      channel: 'email',
      type: 'application_received',
      payload: emailPayload,
    }, client);

    await client.query('COMMIT');
    return { applicantId: applicant.id, statusToken: realToken };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { submitApplication, DuplicateEmailError };
