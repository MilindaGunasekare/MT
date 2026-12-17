const crypto = require('node:crypto');
const sanitizeHtml = require('sanitize-html');
const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const { getDb } = require('../db/database');

// Strong password policy: min 12 chars, uppercase, lowercase, digit, special char
function validateStrongPassword(password) {
  if (typeof password !== 'string' || password.length < 12) {
    return 'Password must be at least 12 characters long.';
  }
  if (!/[A-Z]/.test(password)) return 'Password must include at least one uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must include at least one lowercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must include at least one number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include at least one special character.';
  return null;
}

// Node built-in scrypt hashing (no native C++ deps)
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

// Signed stateless-plus-DB-verified HttpOnly Admin Session Cookie
function signSessionToken(payload) {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', env.SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', env.SESSION_SECRET).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function setAdminSessionCookie(res, admin) {
  const token = signSessionToken({
    id: admin.id,
    email: admin.email,
    role: admin.role,
    exp: Date.now() + 1000 * 60 * 60 * 8, // 8 hours
  });
  res.cookie('milvora_admin_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.IS_PROD,
    maxAge: 1000 * 60 * 60 * 8,
    path: '/',
  });
}

function clearAdminSessionCookie(res) {
  res.clearCookie('milvora_admin_session', { path: '/' });
}

// Middleware: attach current admin if valid
function attachAdmin(req, res, next) {
  res.locals.currentAdmin = null;
  const token = req.cookies && req.cookies.milvora_admin_session;
  const payload = verifySessionToken(token);
  if (!payload) return next();

  const db = getDb();
  const admin = db
    .prepare('SELECT id, name, email, role, last_login_at FROM admins WHERE id = ?')
    .get(payload.id);
  if (admin) {
    req.admin = admin;
    res.locals.currentAdmin = admin;
  }
  next();
}

function requireAdmin(req, res, next) {
  const db = getDb();
  const adminCount = db.prepare('SELECT COUNT(*) as c FROM admins').get().c;
  if (adminCount === 0) {
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(403).json({ error: 'Initial administrator setup required.' });
    }
    return res.redirect('/admin/setup');
  }
  if (!req.admin) {
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(401).json({ error: 'Administrator authentication required.' });
    }
    return res.redirect('/admin/login');
  }
  next();
}

// Double-submit HMAC CSRF token stored in cookie + verified against body/header
function ensureCsrf(req, res, next) {
  let csrfCookie = req.cookies && req.cookies.milvora_csrf;
  if (!csrfCookie) {
    csrfCookie = crypto.randomBytes(24).toString('hex');
    res.cookie('milvora_csrf', csrfCookie, {
      httpOnly: false,
      sameSite: 'lax',
      secure: env.IS_PROD,
      path: '/',
    });
  }
  const hmacToken = crypto
    .createHmac('sha256', env.CSRF_SECRET)
    .update(csrfCookie)
    .digest('hex');
  res.locals.csrfToken = `${csrfCookie}.${hmacToken}`;
  next();
}

function verifyCsrf(req, res, next) {
  const cookieVal = req.cookies && req.cookies.milvora_csrf;
  const submitted = (req.body && req.body._csrf) || (req.query && req.query._csrf) || req.get('x-csrf-token') || '';
  if (!cookieVal || !submitted || !submitted.includes('.')) {
    return res.status(403).render('pages/error', {
      pageTitle: 'Security Verification Failed',
      metaDescription: 'Invalid or expired security token.',
      statusCode: 403,
      message: 'Your session security token expired or could not be verified. Please refresh the page and try again.',
    });
  }
  const [raw, sig] = submitted.split('.');
  const expected = crypto.createHmac('sha256', env.CSRF_SECRET).update(cookieVal).digest('hex');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (raw !== cookieVal || sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return res.status(403).render('pages/error', {
      pageTitle: 'Security Verification Failed',
      metaDescription: 'CSRF verification failed.',
      statusCode: 403,
      message: 'Security verification failed. Please go back, refresh the form, and try again.',
    });
  }
  next();
}

// Strict plain-text sanitizer (strips all HTML tags)
function cleanText(val, maxLen = 1000) {
  if (val === undefined || val === null) return '';
  const stripped = sanitizeHtml(String(val), { allowedTags: [], allowedAttributes: {} });
  return stripped.trim().slice(0, maxLen);
}

// Safe rich-text sanitizer for blog/content if needed
function cleanMultiline(val, maxLen = 20000) {
  if (val === undefined || val === null) return '';
  const stripped = sanitizeHtml(String(val), { allowedTags: [], allowedAttributes: {} });
  return stripped.replace(/\r\n/g, '\n').trim().slice(0, maxLen);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

function hashIp(ip) {
  return crypto.createHash('sha256').update(`${ip || 'unknown'}:${env.SESSION_SECRET}`).digest('hex').slice(0, 16);
}

const inquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many inquiries submitted from this address. Please try again in 15 minutes or contact us on WhatsApp.',
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many authentication attempts. Please wait 15 minutes before trying again.',
});

module.exports = {
  validateStrongPassword,
  hashPassword,
  verifyPassword,
  setAdminSessionCookie,
  clearAdminSessionCookie,
  attachAdmin,
  requireAdmin,
  ensureCsrf,
  verifyCsrf,
  cleanText,
  cleanMultiline,
  isValidEmail,
  hashIp,
  inquiryLimiter,
  authLimiter,
};
