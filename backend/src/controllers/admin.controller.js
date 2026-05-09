'use strict';

const { pool } = require('../config/database');
const applicantModel = require('../models/applicant.model');
const quizModel = require('../models/quiz.model');
const matchModel = require('../models/match.model');
const notificationModel = require('../models/notification.model');
const matchingService = require('../services/matching.service');
const notificationService = require('../services/notification.service');
const config = require('../config');
const { NotFoundError } = require('../middleware/errorHandler.middleware');

async function listApplications(req, res, next) {
  try {
    const { status, search, page = 1, limit = 20 } = req.query;
    const { data, total } = await applicantModel.list({
      status,
      search,
      page: parseInt(page, 10),
      limit: Math.min(parseInt(limit, 10), 100),
    });
    res.json({
      data,
      pagination: {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total,
        totalPages: Math.ceil(total / parseInt(limit, 10)),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getApplication(req, res, next) {
  try {
    const applicant = await applicantModel.findById(req.params.id);
    if (!applicant) throw new NotFoundError('Applicant not found');
    const quiz = await quizModel.findByApplicantId(applicant.id);
    res.json({ ...applicant, quiz: quiz ? quiz.raw_answers : null });
  } catch (err) {
    next(err);
  }
}

async function updateApplicationStatus(req, res, next) {
  try {
    const { status } = req.body;
    const updated = await applicantModel.updateStatus(req.params.id, status);
    if (!updated) throw new NotFoundError('Applicant not found');
    res.json({ success: true, status: updated.status });
  } catch (err) {
    next(err);
  }
}

async function createEvent(req, res, next) {
  try {
    const { title, description, eventDate, location, maxCapacity = 22 } = req.body;
    const result = await pool.query(
      `INSERT INTO events (title, description, event_date, location, max_capacity, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [title, description || null, eventDate, location || null, maxCapacity, req.admin.sub]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function runMatching(req, res, next) {
  try {
    const { id: eventId } = req.params;
    const eventResult = await pool.query('SELECT id FROM events WHERE id = $1', [eventId]);
    if (eventResult.rows.length === 0) throw new NotFoundError('Event not found');

    // Run async, respond immediately
    setImmediate(async () => {
      try {
        await matchingService.runMatchingPipeline(eventId);
        console.log(`Matching pipeline completed for event ${eventId}`);
      } catch (err) {
        console.error(`Matching pipeline failed for event ${eventId}:`, err.message);
      }
    });

    res.status(202).json({ message: 'Matching pipeline started.', eventId });
  } catch (err) {
    next(err);
  }
}

async function getMatches(req, res, next) {
  try {
    const matches = await matchModel.findByEvent(req.params.id);
    res.json({ eventId: req.params.id, matches });
  } catch (err) {
    next(err);
  }
}

async function notifyMatches(req, res, next) {
  try {
    const matches = await matchModel.findByEvent(req.params.id);
    let queued = 0;
    for (const m of matches) {
      if (m.notification_status !== 'pending') continue;
      await notificationModel.enqueue({
        applicantId: m.applicant_id,
        channel: 'email',
        type: 'match_invite',
        payload: { eventId: req.params.id },
      });
      if (m.phone) {
        await notificationModel.enqueue({
          applicantId: m.applicant_id,
          channel: 'whatsapp',
          type: 'match_invite',
          payload: { phone: m.phone, eventId: req.params.id },
        });
      }
      queued++;
    }
    res.status(202).json({ queued, message: 'Notifications dispatched to queue.' });
  } catch (err) {
    next(err);
  }
}

async function acceptApplication(req, res, next) {
  try {
    const applicant = await applicantModel.findById(req.params.id);
    if (!applicant) throw new NotFoundError('Applicant not found');

    const updated = await applicantModel.updateStatus(req.params.id, 'matched');

    const paymentUrl = `${config.frontendUrl}/payment?applicantId=${applicant.id}`;
    await notificationService.sendEmail({
      to: applicant.email,
      subject: "UNDRGROUND — You're Accepted! Confirm Your Seat",
      html: `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto;background:#0a0a0a;color:#f5f5f5;padding:32px;border-radius:8px">
          <h2 style="color:#7b2cbf">Hey ${applicant.full_name},</h2>
          <p style="font-size:16px;line-height:1.6">Congratulations — you've been <strong style="color:#7b2cbf">accepted</strong> to UNDRGROUND.</p>
          <p style="line-height:1.6">We curated a group of 22 people we think you'll genuinely vibe with. Your spot is reserved, but you need to confirm it by completing your payment.</p>
          <a href="${paymentUrl}" style="display:inline-block;background:#7b2cbf;color:#fff;padding:14px 28px;border-radius:6px;text-decoration:none;margin:20px 0;font-weight:600;font-size:15px">
            Confirm Your Seat →
          </a>
          <p style="color:#888;font-size:13px;margin-top:24px">If you have any questions, reply to this email. We'll see you there.</p>
          <p style="color:#555;font-size:12px">UNDRGROUND Hyderabad</p>
        </div>
      `,
    });

    res.json({ success: true, status: updated.status, emailSent: true });
  } catch (err) {
    next(err);
  }
}

async function rejectApplication(req, res, next) {
  try {
    const applicant = await applicantModel.findById(req.params.id);
    if (!applicant) throw new NotFoundError('Applicant not found');

    const updated = await applicantModel.updateStatus(req.params.id, 'rejected');

    res.json({ success: true, status: updated.status });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listApplications,
  getApplication,
  updateApplicationStatus,
  acceptApplication,
  rejectApplication,
  createEvent,
  runMatching,
  getMatches,
  notifyMatches,
};
