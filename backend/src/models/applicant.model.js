'use strict';

const { pool } = require('../config/database');

async function create({ fullName, age, gender, email, profession, phone, socialProfile, statusToken, personalityVector }) {
  const result = await pool.query(
    `INSERT INTO applicants
       (full_name, age, gender, email, profession, phone, social_profile, status_token, personality_vector)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [fullName, age, gender, email, profession, phone, socialProfile, statusToken, personalityVector ? JSON.stringify(personalityVector) : null]
  );
  return result.rows[0];
}

async function findByEmail(email) {
  const result = await pool.query('SELECT * FROM applicants WHERE email = $1', [email]);
  return result.rows[0] || null;
}

async function findById(id) {
  const result = await pool.query('SELECT * FROM applicants WHERE id = $1', [id]);
  return result.rows[0] || null;
}

async function findByStatusToken(token) {
  const result = await pool.query('SELECT * FROM applicants WHERE status_token = $1', [token]);
  return result.rows[0] || null;
}

async function findPendingWithVectors() {
  const result = await pool.query(
    `SELECT a.*, q.raw_answers
     FROM applicants a
     LEFT JOIN quiz_answers q ON q.applicant_id = a.id
     WHERE a.status = 'pending' AND a.personality_vector IS NOT NULL
     ORDER BY a.created_at ASC`
  );
  return result.rows;
}

async function updateStatus(id, status, client = pool) {
  const result = await client.query(
    `UPDATE applicants SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
    [status, id]
  );
  return result.rows[0];
}

async function updatePersonalityVector(id, vector, client = pool) {
  const result = await client.query(
    `UPDATE applicants SET personality_vector = $1, updated_at = NOW() WHERE id = $2 RETURNING id`,
    [JSON.stringify(vector), id]
  );
  return result.rows[0];
}

async function list({ status, search, page = 1, limit = 20 }) {
  const offset = (page - 1) * limit;
  const params = [];
  const conditions = [];

  if (status) {
    params.push(status);
    conditions.push(`a.status = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    conditions.push(`(a.full_name ILIKE $${params.length} OR a.email ILIKE $${params.length})`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  params.push(limit, offset);
  const dataResult = await pool.query(
    `SELECT id, full_name, email, status, profession, created_at
     FROM applicants a
     ${where}
     ORDER BY created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  const countParams = params.slice(0, params.length - 2);
  const countResult = await pool.query(
    `SELECT COUNT(*) FROM applicants a ${where}`,
    countParams
  );

  return {
    data: dataResult.rows,
    total: parseInt(countResult.rows[0].count, 10),
  };
}

module.exports = { create, findByEmail, findById, findByStatusToken, findPendingWithVectors, updateStatus, updatePersonalityVector, list };
