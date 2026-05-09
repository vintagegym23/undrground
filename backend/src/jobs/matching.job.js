'use strict';

const cron = require('node-cron');
const { pool } = require('../config/database');
const config = require('../config');
const matchingService = require('../services/matching.service');

async function getOrCreateWeeklyEvent() {
  const today = new Date();
  const sunday = new Date(today);
  sunday.setDate(today.getDate() + (7 - today.getDay()) % 7);
  const eventDate = sunday.toISOString().split('T')[0];

  const existing = await pool.query(
    `SELECT id FROM events WHERE event_date = $1 AND status = 'planning' LIMIT 1`,
    [eventDate]
  );
  if (existing.rows.length > 0) return existing.rows[0].id;

  const chapter = await pool.query('SELECT COUNT(*) FROM events');
  const chapterNum = parseInt(chapter.rows[0].count, 10) + 1;

  const created = await pool.query(
    `INSERT INTO events (title, event_date, max_capacity, status)
     VALUES ($1, $2, $3, 'planning') RETURNING id`,
    [`UNDRGROUND Hyderabad — Chapter ${chapterNum}`, eventDate, config.matching.eventCapacity]
  );
  return created.rows[0].id;
}

function startMatchingJob() {
  cron.schedule(config.matching.cron, async () => {
    console.log('Weekly matching job started');
    try {
      const eventId = await getOrCreateWeeklyEvent();
      const result = await matchingService.runMatchingPipeline(eventId);
      console.log(`Matching complete: ${result.matched} applicants matched for event ${eventId}`);
    } catch (err) {
      console.error('Weekly matching job failed:', err.message);
    }
  }, {
    timezone: 'Asia/Kolkata',
  });
  console.log(`Matching cron scheduled: ${config.matching.cron} (IST)`);
}

module.exports = { startMatchingJob };
