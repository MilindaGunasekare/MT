const nodemailer = require('nodemailer');
const env = require('../config/env');
const { getDb } = require('../db/database');

function getMailConfig() {
  const db = getDb();
  const rows = db.prepare("SELECT key, value FROM site_settings WHERE key IN ('smtp_host', 'smtp_port', 'smtp_user', 'admin_notification_email')").all();
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));

  const host = env.SMTP.host || map.smtp_host || '';
  const port = Number(env.SMTP.port || map.smtp_port || 587);
  const user = env.SMTP.user || map.smtp_user || '';
  const pass = env.SMTP.pass || '';
  const adminEmail = map.admin_notification_email || env.SMTP.adminEmail || 'milvoratravelsinternational@gmail.com';

  return {
    configured: Boolean(host && user && pass),
    host,
    port,
    secure: env.SMTP.secure,
    user,
    pass,
    from: env.SMTP.from,
    adminEmail,
  };
}

async function sendInquiryNotification(inquiry) {
  const cfg = getMailConfig();
  if (!cfg.configured) {
    return {
      sent: false,
      reason: 'SMTP credentials are not configured yet in environment variables. Inquiry saved safely in database.',
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: { user: cfg.user, pass: cfg.pass },
    });

    await transporter.sendMail({
      from: cfg.from,
      to: cfg.adminEmail,
      replyTo: inquiry.email,
      subject: `[Milvora Inquiry ${inquiry.reference_code}] ${inquiry.full_name} — ${inquiry.destination || inquiry.service_interest || 'Travel Inquiry'}`,
      text: [
        `New Travel Inquiry Received (${inquiry.reference_code})`,
        `----------------------------------------------------`,
        `Full Name: ${inquiry.full_name}`,
        `Email: ${inquiry.email}`,
        `Contact / WhatsApp: ${inquiry.phone_whatsapp}`,
        `Destination: ${inquiry.destination || 'Not specified'}`,
        `Selected Package: ${inquiry.package_title_snapshot || 'None'}`,
        `Preferred Travel Date: ${inquiry.preferred_travel_date || 'Flexible'}`,
        `Travellers: ${inquiry.total_travellers} (Adults: ${inquiry.adults}, Children: ${inquiry.children})`,
        `Estimated Budget: ${inquiry.estimated_budget ? `${inquiry.currency} ${inquiry.estimated_budget}` : 'Not specified'}`,
        `Requirements: ${inquiry.additional_requirements || 'None'}`,
        ``,
        `Manage in Admin Dashboard: ${env.SITE_URL}/admin/inquiries/${inquiry.id}`,
      ].join('\n'),
    });

    return { sent: true };
  } catch (err) {
    return { sent: false, reason: err.message };
  }
}

async function sendPasswordResetEmail(adminEmail, resetUrl) {
  const cfg = getMailConfig();
  if (!cfg.configured) {
    return {
      sent: false,
      reason: 'SMTP not configured.',
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: { user: cfg.user, pass: cfg.pass },
    });

    await transporter.sendMail({
      from: cfg.from,
      to: adminEmail,
      subject: 'Milvora Travels & Tours — Administrator Password Reset',
      text: `A password reset was requested for your Milvora Admin Dashboard account.\n\nReset Link (valid for 30 minutes):\n${resetUrl}\n\nIf you did not request this, please ignore this message.`,
    });
    return { sent: true };
  } catch (err) {
    return { sent: false, reason: err.message };
  }
}

module.exports = {
  getMailConfig,
  sendInquiryNotification,
  sendPasswordResetEmail,
};
