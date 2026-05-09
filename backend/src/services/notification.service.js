'use strict';

const nodemailer = require('nodemailer');
const config = require('../config');

let transporter = null;

function getTransporter() {
  if (!transporter && config.email.user) {
    transporter = nodemailer.createTransport({
      host: config.email.host,
      port: config.email.port,
      secure: config.email.secure,
      auth: { user: config.email.user, pass: config.email.password },
    });
  }
  return transporter;
}

async function sendEmail({ to, subject, html }) {
  const t = getTransporter();
  if (!t) throw new Error('Email transport not configured (SMTP_USER missing)');
  await t.sendMail({
    from: `"${config.email.fromName}" <${config.email.fromAddress}>`,
    to,
    subject,
    html,
  });
}

async function sendWhatsApp({ to, body }) {
  const { twilioAccountSid, twilioAuthToken, twilioFrom } = config.whatsapp;
  if (!twilioAccountSid || !twilioAuthToken) {
    throw new Error('WhatsApp transport not configured (TWILIO credentials missing)');
  }
  const twilio = require('twilio')(twilioAccountSid, twilioAuthToken);
  const toNumber = normalizePhone(to);
  await twilio.messages.create({
    from: twilioFrom,
    to: `whatsapp:${toNumber}`,
    body,
  });
}

function normalizePhone(phone) {
  const digits = phone.replace(/\D/g, '');
  if (phone.startsWith('+')) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

function buildApplicationReceivedEmail(applicant, statusToken) {
  const statusUrl = `${config.frontendUrl}/status?token=${statusToken}`;
  return {
    to: applicant.email,
    subject: 'UNDRGROUND — Application Received',
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;background:#0a0a0a;color:#f5f5f5;padding:32px;border-radius:8px">
        <h2 style="color:#7b2cbf">Hey ${applicant.full_name},</h2>
        <p>We've received your application for UNDRGROUND Hyderabad. We're reviewing it now.</p>
        <p>Check your application status anytime:</p>
        <a href="${statusUrl}" style="display:inline-block;background:#7b2cbf;color:#fff;padding:12px 24px;border-radius:4px;text-decoration:none;margin:16px 0">Check Status</a>
        <p style="color:#888;font-size:12px">You'll hear from us via email or WhatsApp when you're matched.</p>
      </div>
    `,
  };
}

function buildMatchInviteEmail(applicant, eventId) {
  return {
    to: applicant.email,
    subject: "UNDRGROUND — You're In 🎉",
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;background:#0a0a0a;color:#f5f5f5;padding:32px;border-radius:8px">
        <h2 style="color:#7b2cbf">Hey ${applicant.full_name},</h2>
        <p>You've been selected for UNDRGROUND. We curated a group of 22 people we think you'll vibe with.</p>
        <p>Details are on their way. Stay tuned — this is going to be a night worth showing up for.</p>
        <p style="color:#888;font-size:12px">UNDRGROUND Hyderabad</p>
      </div>
    `,
  };
}

function buildMatchInviteWhatsApp(applicant) {
  return `Hey ${applicant.full_name}! You've been selected for UNDRGROUND Hyderabad. We curated a group of 22 people we think you'll genuinely vibe with. Details coming soon. 🎉`;
}

module.exports = {
  sendEmail,
  sendWhatsApp,
  buildApplicationReceivedEmail,
  buildMatchInviteEmail,
  buildMatchInviteWhatsApp,
};
