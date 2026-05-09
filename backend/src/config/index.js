'use strict';

require('dotenv').config();

const required = [
  'DATABASE_URL',
  'ADMIN_JWT_SECRET',
  'STATUS_TOKEN_SECRET',
];

const missing = required.filter((key) => !process.env[key]);
if (missing.length > 0) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

module.exports = {
  port: parseInt(process.env.PORT, 10) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',

  db: {
    connectionString: process.env.DATABASE_URL,
  },

  jwt: {
    adminSecret: process.env.ADMIN_JWT_SECRET,
    statusSecret: process.env.STATUS_TOKEN_SECRET,
    adminExpiresIn: process.env.ADMIN_JWT_EXPIRES_IN || '8h',
    statusExpiresIn: process.env.STATUS_TOKEN_EXPIRES_IN || '90d',
  },

  gemini: {
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  },

  email: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT, 10) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER,
    password: process.env.SMTP_PASSWORD,
    fromName: process.env.EMAIL_FROM_NAME || 'UNDRGROUND',
    fromAddress: process.env.EMAIL_FROM_ADDRESS || process.env.SMTP_USER,
  },

  whatsapp: {
    twilioAccountSid: process.env.TWILIO_ACCOUNT_SID,
    twilioAuthToken: process.env.TWILIO_AUTH_TOKEN,
    twilioFrom: process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886',
  },

  cors: {
    allowedOrigins: (process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:3000,http://localhost:5173')
      .split(',')
      .map((o) => o.trim()),
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
    applicationsMax: parseInt(process.env.RATE_LIMIT_APPLICATIONS_MAX, 10) || 3,
    authMax: parseInt(process.env.RATE_LIMIT_AUTH_MAX, 10) || 10,
    globalMax: parseInt(process.env.RATE_LIMIT_GLOBAL_MAX, 10) || 100,
  },

  matching: {
    eventCapacity: parseInt(process.env.EVENT_CAPACITY, 10) || 22,
    cron: process.env.MATCHING_CRON || '0 10 * * 0',
  },

  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
};
