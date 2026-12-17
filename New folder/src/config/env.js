const path = require('node:path');
const crypto = require('node:crypto');
const fs = require('node:fs');

require('dotenv').config({ path: path.join(process.cwd(), '.env') });

// Ensure data & upload directories exist
const ROOT_DIR = process.cwd();
const DATA_DIR = path.join(ROOT_DIR, 'data');
const UPLOAD_DIR = path.join(ROOT_DIR, 'public', 'uploads');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(path.join(UPLOAD_DIR, 'images'), { recursive: true });
fs.mkdirSync(path.join(UPLOAD_DIR, 'videos'), { recursive: true });
fs.mkdirSync(path.join(UPLOAD_DIR, 'brand'), { recursive: true });

// If SESSION_SECRET or CSRF_SECRET aren't supplied via .env, persist a machine-local secret
// inside data/.secrets.json (ignored by git) so sessions remain valid across restarts in local dev
// without hardcoding secrets in source code.
const localSecretsFile = path.join(DATA_DIR, '.secrets.json');
let persistedSecrets = {};
try {
  if (fs.existsSync(localSecretsFile)) {
    persistedSecrets = JSON.parse(fs.readFileSync(localSecretsFile, 'utf8'));
  }
} catch {
  persistedSecrets = {};
}

function getOrGenerateSecret(envName, keyName) {
  if (process.env[envName] && process.env[envName].trim().length >= 32) {
    return process.env[envName].trim();
  }
  if (!persistedSecrets[keyName]) {
    persistedSecrets[keyName] = crypto.randomBytes(48).toString('hex');
    try {
      fs.writeFileSync(localSecretsFile, JSON.stringify(persistedSecrets, null, 2), { mode: 0o600 });
    } catch {
      // ignore on read-only FS
    }
  }
  return persistedSecrets[keyName];
}

module.exports = {
  ROOT_DIR,
  DATA_DIR,
  UPLOAD_DIR,
  DB_PATH: process.env.DB_PATH || path.join(DATA_DIR, 'milvora.db'),
  PORT: Number(process.env.PORT) || 3000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  IS_PROD: process.env.NODE_ENV === 'production',
  SITE_URL: (process.env.SITE_URL || 'http://localhost:3000').replace(/\/+$/, ''),
  SESSION_SECRET: getOrGenerateSecret('SESSION_SECRET', 'sessionSecret'),
  CSRF_SECRET: getOrGenerateSecret('CSRF_SECRET', 'csrfSecret'),
  GA_MEASUREMENT_ID: (process.env.GA_MEASUREMENT_ID || '').trim(),
  SMTP: {
    host: (process.env.SMTP_HOST || '').trim(),
    port: Number(process.env.SMTP_PORT) || 587,
    secure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
    user: (process.env.SMTP_USER || '').trim(),
    pass: (process.env.SMTP_PASS || '').trim(),
    from: (process.env.SMTP_FROM || 'Milvora Travels & Tours <milvoratravelsinternational@gmail.com>').trim(),
    adminEmail: (process.env.ADMIN_NOTIFICATION_EMAIL || 'milvoratravelsinternational@gmail.com').trim(),
  },
};
