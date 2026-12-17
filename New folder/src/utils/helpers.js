const { getDb } = require('../db/database');

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function getSettingsMap() {
  const db = getDb();
  const rows = db.prepare('SELECT key, value FROM site_settings').all();
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

function getContentMap() {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM site_content').all();
  return Object.fromEntries(rows.map((r) => [r.section_key, r]));
}

function safeJsonParse(str, fallback = []) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function formatPackagePrice(pkg) {
  if (!pkg || pkg.price_on_request || pkg.price_amount === null || pkg.price_amount === undefined || Number(pkg.price_amount) <= 0) {
    return 'Price on Request';
  }
  const curr = pkg.currency === 'LKR' ? 'LKR' : 'USD';
  const num = Number(pkg.price_amount).toLocaleString('en-US', {
    minimumFractionDigits: curr === 'USD' ? 0 : 0,
    maximumFractionDigits: 2,
  });
  return `${curr} ${num}`;
}

function buildWhatsAppLink(whatsappUrl, message) {
  const base = (whatsappUrl || 'https://wa.me/94759105859').split('?')[0];
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

function logActivity(admin, action, entityType = '', entityId = '', details = '') {
  try {
    const db = getDb();
    db.prepare(
      'INSERT INTO activity_logs (admin_id, admin_name, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      admin ? admin.id : null,
      admin ? admin.name : 'System',
      action,
      String(entityType),
      String(entityId),
      String(details)
    );
  } catch {
    // non-fatal
  }
}

module.exports = {
  slugify,
  getSettingsMap,
  getContentMap,
  safeJsonParse,
  formatPackagePrice,
  buildWhatsAppLink,
  logActivity,
};
