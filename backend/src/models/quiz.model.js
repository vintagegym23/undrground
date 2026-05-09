'use strict';

const { pool } = require('../config/database');

async function create({ applicantId, quiz }, client = pool) {
  const q = quiz;
  const result = await client.query(
    `INSERT INTO quiz_answers
       (applicant_id, q1_room_behavior, q2_party_energy, q3_easy_to_talk,
        q4_introvert_score, q5_conversation_starter, q6_red_flags, q7_green_flags,
        q8_hopes, q9_has_boundaries, q9_boundaries, raw_answers)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     RETURNING *`,
    [
      applicantId,
      q.q1 || null,
      q.q2 || null,
      q.q3 || null,
      q.q4 || null,
      q.q5 || null,
      q.q6 || null,
      q.q7 || null,
      q.q8 || null,
      q.q9 ? q.q9.hasBoundaries : null,
      q.q9 && q.q9.hasBoundaries ? q.q9.selected : null,
      JSON.stringify(q),
    ]
  );
  return result.rows[0];
}

async function findByApplicantId(applicantId) {
  const result = await pool.query(
    'SELECT * FROM quiz_answers WHERE applicant_id = $1',
    [applicantId]
  );
  return result.rows[0] || null;
}

module.exports = { create, findByApplicantId };
