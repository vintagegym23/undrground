'use strict';

const notificationModel = require('../models/notification.model');
const applicantModel = require('../models/applicant.model');
const notificationService = require('../services/notification.service');

const DRAIN_INTERVAL_MS = 30 * 1000;

async function processNotification(notification) {
  const applicant = await applicantModel.findById(notification.applicant_id);
  if (!applicant) {
    await notificationModel.markFailed(notification.id, 'Applicant not found');
    return;
  }

  const payload = typeof notification.payload === 'string'
    ? JSON.parse(notification.payload)
    : notification.payload;

  if (notification.channel === 'email') {
    let emailData;
    if (notification.type === 'application_received') {
      emailData = payload;
    } else {
      emailData = notificationService.buildMatchInviteEmail(applicant, payload.eventId);
    }
    await notificationService.sendEmail(emailData);
  } else if (notification.channel === 'whatsapp') {
    const body = notificationService.buildMatchInviteWhatsApp(applicant);
    await notificationService.sendWhatsApp({ to: applicant.phone, body });
  }
}

async function drainQueue() {
  const pending = await notificationModel.dequeueQueued(10);
  for (const notification of pending) {
    try {
      await processNotification(notification);
      await notificationModel.markSent(notification.id);
    } catch (err) {
      console.error(`Notification ${notification.id} failed:`, err.message);
      await notificationModel.markFailed(notification.id, err.message);
    }
  }
}

function startQueue() {
  setInterval(async () => {
    try {
      await drainQueue();
    } catch (err) {
      console.error('Queue drain error:', err.message);
    }
  }, DRAIN_INTERVAL_MS);
  console.log('Notification queue started (30s drain interval)');
}

module.exports = { startQueue };
