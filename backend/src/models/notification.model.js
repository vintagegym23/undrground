'use strict';

const { pool } = require('../config/database');

async function enqueue({ applicantId, channel, type, payload }, client = pool) {
  const result = await client.query(
    `INSERT INTO notifications (applicant_id, channel, type, payload)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [applicantId, channel, type, JSON.stringify(payload)]
  );
  return result.rows[0];
}

async function dequeueQueued(limit = 10) {
  const result = await pool.query(
    `SELECT * FROM notifications
     WHERE status IN ('queued','retrying') AND attempts < 3
     ORDER BY created_at ASC
     LIMIT $1`,
    [limit]
  );
  return result.rows;
}

async function markSent(id) {
  await pool.query(
    `UPDATE notifications SET status = 'sent', sent_at = NOW(), last_attempted = NOW() WHERE id = $1`,
    [id]
  );
}

async function markFailed(id, errorMessage) {
  await pool.query(
    `UPDATE notifications
     SET status = CASE WHEN attempts + 1 >= 3 THEN 'failed' ELSE 'retrying' END,
         attempts = attempts + 1,
         last_attempted = NOW(),
         error_message = $1
     WHERE id = $2`,
    [errorMessage, id]
  );
}

module.exports = { enqueue, dequeueQueued, markSent, markFailed };
