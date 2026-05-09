'use strict';

const { pool } = require('../config/database');

async function bulkCreate(matches, client = pool) {
  if (matches.length === 0) return [];
  const values = matches.map(
    (m, i) => `($${i * 4 + 1}, $${i * 4 + 2}, $${i * 4 + 3}, $${i * 4 + 4})`
  );
  const params = matches.flatMap((m) => [m.eventId, m.applicantId, m.matchScore, m.matchRationale]);
  const result = await client.query(
    `INSERT INTO matches (event_id, applicant_id, match_score, match_rationale)
     VALUES ${values.join(',')}
     ON CONFLICT (event_id, applicant_id) DO NOTHING
     RETURNING *`,
    params
  );
  return result.rows;
}

async function findByEvent(eventId) {
  const result = await pool.query(
    `SELECT m.*, a.full_name, a.email, a.phone
     FROM matches m
     JOIN applicants a ON a.id = m.applicant_id
     WHERE m.event_id = $1
     ORDER BY m.match_score DESC NULLS LAST`,
    [eventId]
  );
  return result.rows;
}

async function markNotified(matchId, client = pool) {
  await client.query(
    `UPDATE matches SET notification_status = 'sent', notified_at = NOW() WHERE id = $1`,
    [matchId]
  );
}

module.exports = { bulkCreate, findByEvent, markNotified };
