'use strict';

const { pool } = require('../config/database');
const config = require('../config');
const applicantModel = require('../models/applicant.model');
const matchModel = require('../models/match.model');
const notificationModel = require('../models/notification.model');
const geminiService = require('./gemini.service');

function ruleFallback(candidates, capacity) {
  const introverts = candidates.filter((c) => c.personality_vector.energyType === 'introvert');
  const ambiverts = candidates.filter((c) => c.personality_vector.energyType === 'ambivert');
  const extroverts = candidates.filter((c) => c.personality_vector.energyType === 'extrovert');

  const third = Math.floor(capacity / 3);
  const selected = [
    ...introverts.slice(0, third),
    ...ambiverts.slice(0, third),
    ...extroverts.slice(0, capacity - 2 * third),
  ].slice(0, capacity);

  return {
    selected: selected.map((c, i) => ({
      applicantId: c.id,
      score: 70 - i,
      rationale: `Rule-based selection — energy type: ${c.personality_vector.energyType}`,
    })),
    groupSummary: 'Rule-based fallback: balanced energy types.',
  };
}

async function runMatchingPipeline(eventId) {
  const candidates = await applicantModel.findPendingWithVectors();
  if (candidates.length === 0) return { matched: 0, message: 'No pending applicants with profiles.' };

  const capacity = config.matching.eventCapacity;
  let result;

  try {
    result = await geminiService.computeGroupCompatibility(candidates, capacity);
  } catch (err) {
    console.warn('Gemini matching failed, using rule-based fallback:', err.message);
    result = ruleFallback(candidates, capacity);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const matchInserts = result.selected.map((s) => ({
      eventId,
      applicantId: s.applicantId,
      matchScore: s.score,
      matchRationale: s.rationale,
    }));

    await matchModel.bulkCreate(matchInserts, client);

    for (const s of result.selected) {
      await applicantModel.updateStatus(s.applicantId, 'matched', client);
      const applicant = candidates.find((c) => c.id === s.applicantId);
      if (!applicant) continue;

      await notificationModel.enqueue({
        applicantId: s.applicantId,
        channel: 'email',
        type: 'match_invite',
        payload: { eventId, score: s.score },
      }, client);

      if (applicant.phone) {
        await notificationModel.enqueue({
          applicantId: s.applicantId,
          channel: 'whatsapp',
          type: 'match_invite',
          payload: { eventId, phone: applicant.phone },
        }, client);
      }
    }

    await client.query('COMMIT');
    return { matched: result.selected.length, groupSummary: result.groupSummary };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { runMatchingPipeline };
