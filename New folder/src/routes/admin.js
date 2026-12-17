const express = require('express');
const crypto = require('node:crypto');
const env = require('../config/env');
const { getDb } = require('../db/database');
const { PACKAGE_CATEGORIES, INQUIRY_STATUSES, BLOG_CATEGORIES } = require('../db/seed');
const {
  validateStrongPassword,
  hashPassword,
  verifyPassword,
  setAdminSessionCookie,
  clearAdminSessionCookie,
  requireAdmin,
  verifyCsrf,
  cleanText,
  cleanMultiline,
  isValidEmail,
  authLimiter,
} = require('../middleware/security');
const {
  slugify,
  getSettingsMap,
  getContentMap,
  safeJsonParse,
  formatPackagePrice,
  buildWhatsAppLink,
  logActivity,
} = require('../utils/helpers');
const { uploadImage, uploadBrand, uploadMedia } = require('../utils/uploads');
const { getMailConfig, sendPasswordResetEmail } = require('../utils/mailer');

const router = express.Router();

function renderAdmin(res, view, data = {}) {
  const settings = getSettingsMap();
  return res.render(view, {
    settings,
    PACKAGE_CATEGORIES,
    INQUIRY_STATUSES,
    BLOG_CATEGORIES,
    formatPackagePrice,
    buildWhatsAppLink,
    safeJsonParse,
    flashSuccess: data.flashSuccess || null,
    flashError: data.flashError || res.locals.queryErr || null,
    ...data,
  });
}

// Graceful Multer upload wrapper so upload size/MIME errors redirect inside Admin with flashError
function handleUpload(multerMw, fallbackRedirect) {
  return (req, res, next) => {
    multerMw(req, res, (err) => {
      if (err) {
        let msg = err.message || 'File upload failed.';
        if (err.code === 'LIMIT_FILE_SIZE') {
          msg = 'Uploaded file exceeds the maximum allowed size limit.';
        } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          msg = 'Too many files or unexpected upload field.';
        }
        const sep = fallbackRedirect.includes('?') ? '&' : '?';
        return res.redirect(`${fallbackRedirect}${sep}err=${encodeURIComponent(msg)}`);
      }
      next();
    });
  };
}

// ==========================================
// 1. FIRST-RUN ADMIN SETUP (Locks permanently once 1st admin exists)
// ==========================================
router.get('/setup', (req, res) => {
  const db = getDb();
  const count = db.prepare('SELECT COUNT(*) as c FROM admins').get().c;
  if (count > 0) {
    return res.redirect('/admin/login');
  }
  renderAdmin(res, 'admin/setup', {
    pageTitle: 'Initial Administrator Setup | Milvora Admin',
    error: null,
  });
});

router.post('/setup', authLimiter, verifyCsrf, (req, res) => {
  const db = getDb();
  const count = db.prepare('SELECT COUNT(*) as c FROM admins').get().c;
  if (count > 0) {
    return res.status(403).send('Initial setup is already completed and permanently locked.');
  }

  const name = cleanText(req.body.name, 100);
  const email = cleanText(req.body.email, 160).toLowerCase();
  const password = String(req.body.password || '');
  const confirmPassword = String(req.body.confirm_password || '');

  if (name.length < 2) {
    return renderAdmin(res, 'admin/setup', {
      pageTitle: 'Initial Administrator Setup | Milvora Admin',
      error: 'Please enter the administrator full name.',
    });
  }
  if (!isValidEmail(email)) {
    return renderAdmin(res, 'admin/setup', {
      pageTitle: 'Initial Administrator Setup | Milvora Admin',
      error: 'Please enter a valid administrator email address.',
    });
  }
  if (password !== confirmPassword) {
    return renderAdmin(res, 'admin/setup', {
      pageTitle: 'Initial Administrator Setup | Milvora Admin',
      error: 'Passwords do not match.',
    });
  }
  const pwErr = validateStrongPassword(password);
  if (pwErr) {
    return renderAdmin(res, 'admin/setup', {
      pageTitle: 'Initial Administrator Setup | Milvora Admin',
      error: pwErr,
    });
  }

  const hash = hashPassword(password);
  const info = db
    .prepare('INSERT INTO admins (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
    .run(name, email, hash, 'owner_admin');

  const newAdmin = db.prepare('SELECT id, name, email, role FROM admins WHERE id = ?').get(info.lastInsertRowid);
  setAdminSessionCookie(res, newAdmin);
  logActivity(newAdmin, 'ADMIN_SETUP', 'admin', newAdmin.id, 'Initial owner administrator account created');
  res.redirect('/admin');
});

// ==========================================
// 2. SECURE ADMIN LOGIN, LOGOUT & PASSWORD RESET
// ==========================================
router.get('/login', (req, res) => {
  const db = getDb();
  const count = db.prepare('SELECT COUNT(*) as c FROM admins').get().c;
  if (count === 0) {
    return res.redirect('/admin/setup');
  }
  if (req.admin) {
    return res.redirect('/admin');
  }
  renderAdmin(res, 'admin/login', {
    pageTitle: 'Admin Login | Milvora Travels & Tours',
    error: null,
    notice: req.query.reset === '1' ? 'Password updated successfully. Please sign in with your new password.' : null,
  });
});

router.post('/login', authLimiter, verifyCsrf, (req, res) => {
  const db = getDb();
  const email = cleanText(req.body.email, 160).toLowerCase();
  const password = String(req.body.password || '');

  const admin = db.prepare('SELECT * FROM admins WHERE email = ?').get(email);
  if (!admin) {
    return res.status(401).render('admin/login', {
      settings: getSettingsMap(),
      pageTitle: 'Admin Login | Milvora Travels & Tours',
      error: 'Invalid email or password.',
      notice: null,
    });
  }

  if (admin.locked_until && new Date(admin.locked_until).getTime() > Date.now()) {
    return res.status(423).render('admin/login', {
      settings: getSettingsMap(),
      pageTitle: 'Admin Login | Milvora Travels & Tours',
      error: 'Account temporarily locked due to repeated failed attempts. Please try again in 15 minutes or reset your password.',
      notice: null,
    });
  }

  if (!verifyPassword(password, admin.password_hash)) {
    const attempts = (admin.failed_attempts || 0) + 1;
    const lockUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;
    db.prepare('UPDATE admins SET failed_attempts = ?, locked_until = ? WHERE id = ?').run(attempts, lockUntil, admin.id);
    return res.status(401).render('admin/login', {
      settings: getSettingsMap(),
      pageTitle: 'Admin Login | Milvora Travels & Tours',
      error: 'Invalid email or password.',
      notice: null,
    });
  }

  db.prepare("UPDATE admins SET failed_attempts = 0, locked_until = NULL, last_login_at = datetime('now') WHERE id = ?").run(admin.id);
  setAdminSessionCookie(res, admin);
  logActivity(admin, 'LOGIN', 'admin', admin.id, 'Administrator signed in');
  res.redirect('/admin');
});

router.post('/logout', verifyCsrf, (req, res) => {
  if (req.admin) {
    logActivity(req.admin, 'LOGOUT', 'admin', req.admin.id, 'Administrator signed out');
  }
  clearAdminSessionCookie(res);
  res.redirect('/admin/login');
});

router.get('/forgot-password', (req, res) => {
  const mailCfg = getMailConfig();
  renderAdmin(res, 'admin/forgot-password', {
    pageTitle: 'Reset Password | Milvora Admin',
    smtpConfigured: mailCfg.configured,
    sentMessage: null,
    error: null,
  });
});

router.post('/forgot-password', authLimiter, verifyCsrf, async (req, res) => {
  const db = getDb();
  const email = cleanText(req.body.email, 160).toLowerCase();
  const mailCfg = getMailConfig();

  const genericMsg =
    'If an administrator account matches that email and SMTP is configured, a password reset link valid for 30 minutes has been dispatched.';

  if (!isValidEmail(email)) {
    return renderAdmin(res, 'admin/forgot-password', {
      pageTitle: 'Reset Password | Milvora Admin',
      smtpConfigured: mailCfg.configured,
      sentMessage: null,
      error: 'Please enter a valid email address.',
    });
  }

  const admin = db.prepare('SELECT id, email FROM admins WHERE email = ?').get(email);
  if (admin && mailCfg.configured) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO password_resets (admin_id, token_hash, expires_at) VALUES (?, ?, ?)').run(admin.id, tokenHash, expiresAt);
    const resetUrl = `${env.SITE_URL}/admin/reset-password/${rawToken}`;
    await sendPasswordResetEmail(admin.email, resetUrl);
    logActivity(null, 'PASSWORD_RESET_REQUESTED', 'admin', admin.id, 'Password reset email dispatched');
  }

  renderAdmin(res, 'admin/forgot-password', {
    pageTitle: 'Reset Password | Milvora Admin',
    smtpConfigured: mailCfg.configured,
    sentMessage: mailCfg.configured
      ? genericMsg
      : 'SMTP email delivery is not configured yet on this server. To reset an administrator password offline securely, run `npm run create-admin` in the server console.',
    error: null,
  });
});

router.get('/reset-password/:token', (req, res) => {
  const db = getDb();
  const tokenHash = crypto.createHash('sha256').update(String(req.params.token || '')).digest('hex');
  const row = db
    .prepare('SELECT * FROM password_resets WHERE token_hash = ? AND used_at IS NULL')
    .get(tokenHash);

  if (!row || new Date(row.expires_at).getTime() < Date.now()) {
    return renderAdmin(res, 'admin/reset-password', {
      pageTitle: 'Reset Password | Milvora Admin',
      token: '',
      invalidToken: true,
      error: 'This password reset link is invalid or has expired.',
    });
  }

  renderAdmin(res, 'admin/reset-password', {
    pageTitle: 'Set New Password | Milvora Admin',
    token: req.params.token,
    invalidToken: false,
    error: null,
  });
});

router.post('/reset-password/:token', authLimiter, verifyCsrf, (req, res) => {
  const db = getDb();
  const tokenHash = crypto.createHash('sha256').update(String(req.params.token || '')).digest('hex');
  const row = db
    .prepare('SELECT * FROM password_resets WHERE token_hash = ? AND used_at IS NULL')
    .get(tokenHash);

  if (!row || new Date(row.expires_at).getTime() < Date.now()) {
    return renderAdmin(res, 'admin/reset-password', {
      pageTitle: 'Reset Password | Milvora Admin',
      token: '',
      invalidToken: true,
      error: 'This password reset link is invalid or has expired.',
    });
  }

  const password = String(req.body.password || '');
  const confirm = String(req.body.confirm_password || '');
  if (password !== confirm) {
    return renderAdmin(res, 'admin/reset-password', {
      pageTitle: 'Set New Password | Milvora Admin',
      token: req.params.token,
      invalidToken: false,
      error: 'Passwords do not match.',
    });
  }
  const pwErr = validateStrongPassword(password);
  if (pwErr) {
    return renderAdmin(res, 'admin/reset-password', {
      pageTitle: 'Set New Password | Milvora Admin',
      token: req.params.token,
      invalidToken: false,
      error: pwErr,
    });
  }

  const hash = hashPassword(password);
  db.prepare("UPDATE admins SET password_hash = ?, failed_attempts = 0, locked_until = NULL, updated_at = datetime('now') WHERE id = ?").run(hash, row.admin_id);
  db.prepare("UPDATE password_resets SET used_at = datetime('now') WHERE id = ?").run(row.id);
  logActivity(null, 'PASSWORD_RESET_COMPLETED', 'admin', row.admin_id, 'Administrator password updated via reset link');
  res.redirect('/admin/login?reset=1');
});

// ==========================================
// PROTECTED ADMIN ROUTES BELOW
// ==========================================
router.use(requireAdmin);
router.use((req, res, next) => {
  res.locals.queryErr = req.query && req.query.err ? cleanText(req.query.err, 250) : null;
  next();
});

// 3. DASHBOARD OVERVIEW
router.get('/', (req, res) => {
  const db = getDb();
  const stats = {
    totalInquiries: db.prepare('SELECT COUNT(*) as c FROM inquiries').get().c,
    newInquiries: db.prepare("SELECT COUNT(*) as c FROM inquiries WHERE status = 'New'").get().c,
    confirmedInquiries: db.prepare("SELECT COUNT(*) as c FROM inquiries WHERE status = 'Confirmed'").get().c,
    publishedPackages: db.prepare('SELECT COUNT(*) as c FROM packages WHERE is_published = 1').get().c,
    totalPackages: db.prepare('SELECT COUNT(*) as c FROM packages').get().c,
    activeDestinations: db.prepare('SELECT COUNT(*) as c FROM destinations WHERE is_active = 1').get().c,
    approvedReviews: db.prepare("SELECT COUNT(*) as c FROM reviews WHERE status = 'approved'").get().c,
    publishedPosts: db.prepare('SELECT COUNT(*) as c FROM blog_posts WHERE is_published = 1').get().c,
  };

  const recentInquiries = db
    .prepare('SELECT * FROM inquiries ORDER BY id DESC LIMIT 8')
    .all();

  const recentActivity = db
    .prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 10')
    .all();

  renderAdmin(res, 'admin/dashboard', {
    pageTitle: 'Admin Dashboard | Milvora Travels & Tours',
    activeNav: 'overview',
    stats,
    recentInquiries,
    recentActivity,
  });
});

// ==========================================
// 4. PACKAGE & PRICING MANAGEMENT
// ==========================================
router.get('/packages', (req, res) => {
  const db = getDb();
  const packages = db
    .prepare(
      `SELECT p.*, d.name as destination_name
       FROM packages p
       LEFT JOIN destinations d ON p.destination_id = d.id
       ORDER BY p.id DESC`
    )
    .all();

  renderAdmin(res, 'admin/packages', {
    pageTitle: 'Package & Pricing Management | Milvora Admin',
    activeNav: 'packages',
    packages,
    flashSuccess: req.query.saved ? 'Package saved successfully.' : req.query.deleted ? 'Package deleted.' : null,
  });
});

router.get('/packages/new', (req, res) => {
  const db = getDb();
  const destinations = db.prepare('SELECT id, name FROM destinations ORDER BY sort_order ASC').all();
  renderAdmin(res, 'admin/package-form', {
    pageTitle: 'Create Tour Package | Milvora Admin',
    activeNav: 'packages',
    pkg: null,
    destinations,
    error: null,
  });
});

router.get('/packages/:id/edit', (req, res) => {
  const db = getDb();
  const pkg = db.prepare('SELECT * FROM packages WHERE id = ?').get(Number(req.params.id));
  if (!pkg) return res.redirect('/admin/packages');
  const destinations = db.prepare('SELECT id, name FROM destinations ORDER BY sort_order ASC').all();
  renderAdmin(res, 'admin/package-form', {
    pageTitle: `Edit Package: ${pkg.title} | Milvora Admin`,
    activeNav: 'packages',
    pkg,
    destinations,
    error: null,
  });
});

const pkgUploadFields = uploadImage.fields([
  { name: 'main_image_file', maxCount: 1 },
  { name: 'gallery_files', maxCount: 8 },
]);

router.post('/packages/save', handleUpload(pkgUploadFields, '/admin/packages'), verifyCsrf, (req, res) => {
  const db = getDb();
  const id = Number(req.body.id) || null;
  const title = cleanText(req.body.title, 180);
  const destinationId = Number(req.body.destination_id) || null;
  const category = PACKAGE_CATEGORIES.includes(req.body.category)
    ? req.body.category
    : 'International Tour Packages';
  const shortDesc = cleanText(req.body.short_description, 500);
  const fullDesc = cleanMultiline(req.body.full_description, 8000);
  const duration = cleanText(req.body.duration, 100);
  const availableDates = cleanText(req.body.available_dates, 250);
  const importantNotes = cleanMultiline(req.body.important_notes, 2000);
  const isFeatured = req.body.is_featured === '1' ? 1 : 0;
  const isPublished = req.body.is_published === '1' ? 1 : 0;

  // Pricing rules: strictly fixed only when confirmed, else Price on Request
  const priceOnRequest = req.body.price_on_request === '1' ? 1 : 0;
  const currency = req.body.currency === 'LKR' ? 'LKR' : 'USD';
  const rawPrice = parseFloat(req.body.price_amount);
  const priceAmount = !priceOnRequest && Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : null;
  const finalPriceOnRequest = priceAmount === null ? 1 : priceOnRequest;

  // Parse itinerary lines ("Day 1 | Title | Detail")
  const itineraryLines = cleanMultiline(req.body.itinerary_text, 10000)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split('|').map((p) => p.trim());
      return {
        day: parts[0] || 'Day',
        title: parts[1] || parts[0] || 'Itinerary Stop',
        detail: parts[2] || parts[1] || '',
      };
    });

  const inclusions = cleanMultiline(req.body.inclusions_text, 4000)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const exclusions = cleanMultiline(req.body.exclusions_text, 4000)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  let mainImage = cleanText(req.body.existing_main_image, 300) || '/images/dest-thailand.jpg';
  if (req.files && req.files.main_image_file && req.files.main_image_file[0]) {
    mainImage = `/uploads/images/${req.files.main_image_file[0].filename}`;
  }

  let galleryArr = safeJsonParse(req.body.existing_gallery_json, []);
  if (!Array.isArray(galleryArr)) galleryArr = [];
  if (req.files && req.files.gallery_files) {
    for (const f of req.files.gallery_files) {
      galleryArr.push(`/uploads/images/${f.filename}`);
    }
  }
  if (req.body.clear_gallery === '1') {
    galleryArr = [];
  }

  if (title.length < 3 || shortDesc.length < 5) {
    const destinations = db.prepare('SELECT id, name FROM destinations ORDER BY sort_order ASC').all();
    return renderAdmin(res, 'admin/package-form', {
      pageTitle: 'Package Form | Milvora Admin',
      activeNav: 'packages',
      pkg: { ...req.body, id },
      destinations,
      error: 'Package title and short description are required.',
    });
  }

  let slug = slugify(req.body.slug || title);
  if (!slug) slug = `package-${Date.now()}`;

  if (id) {
    db.prepare(
      `UPDATE packages SET
        slug = ?, title = ?, destination_id = ?, category = ?, short_description = ?, full_description = ?,
        main_image = ?, gallery_json = ?, duration = ?, itinerary_json = ?, inclusions_json = ?, exclusions_json = ?,
        available_dates = ?, price_amount = ?, currency = ?, price_on_request = ?, important_notes = ?,
        is_featured = ?, is_published = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      slug,
      title,
      destinationId,
      category,
      shortDesc,
      fullDesc,
      mainImage,
      JSON.stringify(galleryArr),
      duration,
      JSON.stringify(itineraryLines),
      JSON.stringify(inclusions),
      JSON.stringify(exclusions),
      availableDates,
      priceAmount,
      currency,
      finalPriceOnRequest,
      importantNotes,
      isFeatured,
      isPublished,
      id
    );
    logActivity(req.admin, 'UPDATE_PACKAGE', 'package', id, `Updated package "${title}"`);
  } else {
    const existingSlug = db.prepare('SELECT id FROM packages WHERE slug = ?').get(slug);
    if (existingSlug) slug = `${slug}-${Date.now().toString().slice(-4)}`;
    const info = db
      .prepare(
        `INSERT INTO packages (
          slug, title, destination_id, category, short_description, full_description,
          main_image, gallery_json, duration, itinerary_json, inclusions_json, exclusions_json,
          available_dates, price_amount, currency, price_on_request, important_notes, is_featured, is_published
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        slug,
        title,
        destinationId,
        category,
        shortDesc,
        fullDesc,
        mainImage,
        JSON.stringify(galleryArr),
        duration,
        JSON.stringify(itineraryLines),
        JSON.stringify(inclusions),
        JSON.stringify(exclusions),
        availableDates,
        priceAmount,
        currency,
        finalPriceOnRequest,
        importantNotes,
        isFeatured,
        isPublished
      );
    logActivity(req.admin, 'CREATE_PACKAGE', 'package', info.lastInsertRowid, `Created package "${title}"`);
  }

  res.redirect('/admin/packages?saved=1');
});

router.post('/packages/:id/toggle', verifyCsrf, (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const pkg = db.prepare('SELECT id, title, is_published FROM packages WHERE id = ?').get(id);
  if (pkg) {
    const nextState = pkg.is_published ? 0 : 1;
    db.prepare("UPDATE packages SET is_published = ?, updated_at = datetime('now') WHERE id = ?").run(nextState, id);
    logActivity(req.admin, nextState ? 'PUBLISH_PACKAGE' : 'UNPUBLISH_PACKAGE', 'package', id, pkg.title);
  }
  res.redirect('/admin/packages');
});

router.post('/packages/:id/delete', verifyCsrf, (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const pkg = db.prepare('SELECT title FROM packages WHERE id = ?').get(id);
  if (pkg) {
    db.prepare('DELETE FROM packages WHERE id = ?').run(id);
    logActivity(req.admin, 'DELETE_PACKAGE', 'package', id, `Deleted package "${pkg.title}"`);
  }
  res.redirect('/admin/packages?deleted=1');
});

// ==========================================
// 5. DESTINATION MANAGEMENT
// ==========================================
router.get('/destinations', (req, res) => {
  const db = getDb();
  const destinations = db.prepare('SELECT * FROM destinations ORDER BY sort_order ASC, id ASC').all();
  renderAdmin(res, 'admin/destinations', {
    pageTitle: 'Destination Management | Milvora Admin',
    activeNav: 'destinations',
    destinations,
    flashSuccess: req.query.saved ? 'Destination saved successfully.' : null,
  });
});

router.post('/destinations/save', handleUpload(uploadImage.single('image_file'), '/admin/destinations'), verifyCsrf, (req, res) => {
  const db = getDb();
  const id = Number(req.body.id) || null;
  const name = cleanText(req.body.name, 100);
  const countryLabel = cleanText(req.body.country_label, 80);
  const tagline = cleanText(req.body.tagline, 200);
  const description = cleanMultiline(req.body.description, 4000);
  const bestTime = cleanText(req.body.best_time, 120);
  const highlights = cleanMultiline(req.body.highlights_text, 2000)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const isActive = req.body.is_active === '1' ? 1 : 0;
  const sortOrder = parseInt(req.body.sort_order || '10', 10) || 10;

  if (name.length < 2 || description.length < 5) {
    return res.redirect('/admin/destinations?err=' + encodeURIComponent('Destination name and description are required.'));
  }

  let imageUrl = cleanText(req.body.existing_image_url, 300) || '/images/dest-thailand.jpg';
  if (req.file) {
    imageUrl = `/uploads/images/${req.file.filename}`;
  }

  if (id) {
    db.prepare(
      `UPDATE destinations SET
        name = ?, country_label = ?, tagline = ?, description = ?,
        highlights_json = ?, best_time = ?, image_url = ?, is_active = ?, sort_order = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(name, countryLabel, tagline, description, JSON.stringify(highlights), bestTime, imageUrl, isActive, sortOrder, id);
    logActivity(req.admin, 'UPDATE_DESTINATION', 'destination', id, `Updated destination "${name}"`);
  } else if (name.length >= 2) {
    let slug = slugify(name);
    const exists = db.prepare('SELECT id FROM destinations WHERE slug = ?').get(slug);
    if (exists) slug = `${slug}-${Date.now().toString().slice(-3)}`;
    const info = db
      .prepare(
        `INSERT INTO destinations (slug, name, country_label, tagline, description, highlights_json, best_time, image_url, is_active, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(slug, name, countryLabel, tagline, description, JSON.stringify(highlights), bestTime, imageUrl, isActive, sortOrder);
    logActivity(req.admin, 'CREATE_DESTINATION', 'destination', info.lastInsertRowid, `Added destination "${name}"`);
  }

  res.redirect('/admin/destinations?saved=1');
});

// ==========================================
// 6. CUSTOMER INQUIRY MANAGEMENT
// ==========================================
router.get('/inquiries', (req, res) => {
  const db = getDb();
  const statusFilter = cleanText(req.query.status || '', 50);
  const search = cleanText(req.query.q || '', 120);

  let sql = 'SELECT * FROM inquiries WHERE 1=1';
  const params = [];
  if (statusFilter && INQUIRY_STATUSES.includes(statusFilter)) {
    sql += ' AND status = ?';
    params.push(statusFilter);
  }
  if (search) {
    sql += ' AND (reference_code LIKE ? OR full_name LIKE ? OR email LIKE ? OR phone_whatsapp LIKE ? OR destination LIKE ?)';
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }
  sql += ' ORDER BY id DESC';

  const inquiries = db.prepare(sql).all(...params);

  renderAdmin(res, 'admin/inquiries', {
    pageTitle: 'Customer Inquiry Management | Milvora Admin',
    activeNav: 'inquiries',
    inquiries,
    statusFilter,
    search,
  });
});

router.get('/inquiries/:id', (req, res) => {
  const db = getDb();
  const inquiry = db.prepare('SELECT * FROM inquiries WHERE id = ?').get(Number(req.params.id));
  if (!inquiry) return res.redirect('/admin/inquiries');
  const notes = db
    .prepare('SELECT * FROM inquiry_notes WHERE inquiry_id = ? ORDER BY id DESC')
    .all(inquiry.id);

  renderAdmin(res, 'admin/inquiry-detail', {
    pageTitle: `Inquiry ${inquiry.reference_code} | Milvora Admin`,
    activeNav: 'inquiries',
    inquiry,
    notes,
    flashSuccess: req.query.updated ? 'Inquiry updated.' : null,
  });
});

router.post('/inquiries/:id/update', verifyCsrf, (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const inquiry = db.prepare('SELECT * FROM inquiries WHERE id = ?').get(id);
  if (!inquiry) return res.redirect('/admin/inquiries');

  const newStatus = INQUIRY_STATUSES.includes(req.body.status) ? req.body.status : inquiry.status;
  const note = cleanMultiline(req.body.note, 2000);

  if (newStatus !== inquiry.status) {
    db.prepare("UPDATE inquiries SET status = ?, updated_at = datetime('now') WHERE id = ?").run(newStatus, id);
  }

  if (note || newStatus !== inquiry.status) {
    db.prepare(
      'INSERT INTO inquiry_notes (inquiry_id, admin_id, admin_name, note, status_from, status_to) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      id,
      req.admin.id,
      req.admin.name,
      note || `Status updated from ${inquiry.status} to ${newStatus}.`,
      inquiry.status,
      newStatus
    );
    logActivity(req.admin, 'UPDATE_INQUIRY', 'inquiry', inquiry.reference_code, `${inquiry.status} -> ${newStatus}`);
  }

  res.redirect(`/admin/inquiries/${id}?updated=1`);
});

// ==========================================
// 7. GALLERY & VIDEO MANAGEMENT
// ==========================================
router.get('/gallery', (req, res) => {
  const db = getDb();
  const items = db.prepare('SELECT * FROM gallery_items ORDER BY sort_order ASC, id DESC').all();
  renderAdmin(res, 'admin/gallery', {
    pageTitle: 'Gallery & Video Management | Milvora Admin',
    activeNav: 'gallery',
    items,
    flashSuccess: req.query.saved ? 'Media item saved.' : null,
  });
});

router.post('/gallery/save', handleUpload(uploadMedia.single('media_file'), '/admin/gallery'), verifyCsrf, (req, res) => {
  const db = getDb();
  const title = cleanText(req.body.title, 150);
  const category = cleanText(req.body.category, 60) || 'Destinations';
  const mediaType = req.body.media_type === 'video' ? 'video' : 'image';
  const caption = cleanText(req.body.caption, 400);
  const sortOrder = parseInt(req.body.sort_order || '10', 10) || 10;
  const isIllustrative = req.body.is_illustrative === '1' ? 1 : 0;

  let mediaUrl = cleanText(req.body.media_url_text, 400);
  if (req.file) {
    mediaUrl = `/uploads/images/${req.file.filename}`;
  }

  if (title.length < 2 || !mediaUrl) {
    return res.redirect('/admin/gallery?err=' + encodeURIComponent('Media title and an uploaded file or valid media path are required.'));
  }

  const info = db
    .prepare(
      'INSERT INTO gallery_items (title, category, media_type, media_url, thumbnail_url, caption, is_illustrative, sort_order, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)'
    )
    .run(title, category, mediaType, mediaUrl, mediaType === 'image' ? mediaUrl : '', caption, isIllustrative, sortOrder);
  logActivity(req.admin, 'ADD_GALLERY_MEDIA', 'gallery', info.lastInsertRowid, title);
  res.redirect('/admin/gallery?saved=1');
});

router.post('/gallery/:id/toggle', verifyCsrf, (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const item = db.prepare('SELECT is_published, title FROM gallery_items WHERE id = ?').get(id);
  if (item) {
    db.prepare('UPDATE gallery_items SET is_published = ? WHERE id = ?').run(item.is_published ? 0 : 1, id);
  }
  res.redirect('/admin/gallery');
});

router.post('/gallery/:id/delete', verifyCsrf, (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM gallery_items WHERE id = ?').run(Number(req.params.id));
  logActivity(req.admin, 'DELETE_GALLERY_MEDIA', 'gallery', req.params.id, 'Removed media item');
  res.redirect('/admin/gallery?saved=1');
});

// ==========================================
// 8. STAFF PROFILE MANAGEMENT
// ==========================================
router.get('/team', (req, res) => {
  const db = getDb();
  const members = db.prepare('SELECT * FROM staff_members ORDER BY sort_order ASC, id ASC').all();
  renderAdmin(res, 'admin/team', {
    pageTitle: 'Staff Profile Management | Milvora Admin',
    activeNav: 'team',
    members,
    flashSuccess: req.query.saved ? 'Team profile updated.' : null,
  });
});

router.post('/team/save', handleUpload(uploadImage.single('photo_file'), '/admin/team'), verifyCsrf, (req, res) => {
  const db = getDb();
  const id = Number(req.body.id) || null;
  const name = cleanText(req.body.name, 120);
  const designation = cleanText(req.body.designation, 120);
  const bio = cleanMultiline(req.body.bio, 1500);
  const contactNumber = cleanText(req.body.contact_number, 60);
  const email = cleanText(req.body.email, 160);
  const isPlaceholder = req.body.is_placeholder === '1' ? 1 : 0;
  const isPublished = req.body.is_published === '1' ? 1 : 0;
  const sortOrder = parseInt(req.body.sort_order || '10', 10) || 10;

  if (name.length < 2 || designation.length < 2) {
    return res.redirect('/admin/team?err=' + encodeURIComponent('Staff name and designation are required.'));
  }
  if (email && !isValidEmail(email)) {
    return res.redirect('/admin/team?err=' + encodeURIComponent('Please enter a valid email address or leave it blank.'));
  }

  let photoUrl = cleanText(req.body.existing_photo_url, 300);
  if (req.file) {
    photoUrl = `/uploads/images/${req.file.filename}`;
  }

  if (id) {
    db.prepare(
      `UPDATE staff_members SET
        name = ?, designation = ?, is_placeholder = ?, photo_url = ?, bio = ?,
        contact_number = ?, email = ?, sort_order = ?, is_published = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(name, designation, isPlaceholder, photoUrl, bio, contactNumber, email, sortOrder, isPublished, id);
    logActivity(req.admin, 'UPDATE_STAFF', 'staff', id, `${name} (${designation})`);
  } else if (name && designation) {
    const info = db
      .prepare(
        'INSERT INTO staff_members (name, designation, is_placeholder, photo_url, bio, contact_number, email, sort_order, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(name, designation, isPlaceholder, photoUrl, bio, contactNumber, email, sortOrder, isPublished);
    logActivity(req.admin, 'ADD_STAFF', 'staff', info.lastInsertRowid, `${name} (${designation})`);
  }

  res.redirect('/admin/team?saved=1');
});

router.post('/team/:id/delete', verifyCsrf, (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM staff_members WHERE id = ?').run(Number(req.params.id));
  res.redirect('/admin/team?saved=1');
});

// ==========================================
// 9. CUSTOMER REVIEWS MANAGEMENT
// ==========================================
router.get('/reviews', (req, res) => {
  const db = getDb();
  const reviews = db.prepare('SELECT * FROM reviews ORDER BY id DESC').all();
  renderAdmin(res, 'admin/reviews', {
    pageTitle: 'Customer Reviews Management | Milvora Admin',
    activeNav: 'reviews',
    reviews,
    flashSuccess: req.query.saved ? 'Reviews updated.' : null,
  });
});

router.post('/reviews/save', handleUpload(uploadImage.single('photo_file'), '/admin/reviews'), verifyCsrf, (req, res) => {
  const db = getDb();
  const id = Number(req.body.id) || null;
  const customerName = cleanText(req.body.customer_name, 120);
  const rating = Math.max(1, Math.min(5, parseInt(req.body.rating || '5', 10) || 5));
  const reviewText = cleanMultiline(req.body.review_text, 2000);
  const travelDest = cleanText(req.body.travel_destination, 120);
  const reviewDate = cleanText(req.body.review_date, 40);
  const status = ['pending', 'approved', 'hidden'].includes(req.body.status) ? req.body.status : 'approved';

  if (customerName.length < 2 || reviewText.length < 5) {
    return res.redirect('/admin/reviews?err=' + encodeURIComponent('Customer name and review text are required.'));
  }

  let photo = cleanText(req.body.existing_photo, 300);
  if (req.file) photo = `/uploads/images/${req.file.filename}`;

  if (id) {
    db.prepare(
      "UPDATE reviews SET customer_name = ?, rating = ?, review_text = ?, customer_photo = ?, travel_destination = ?, review_date = ?, status = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(customerName, rating, reviewText, photo, travelDest, reviewDate, status, id);
    logActivity(req.admin, 'UPDATE_REVIEW', 'review', id, `Status: ${status}`);
  } else if (customerName && reviewText) {
    const info = db
      .prepare(
        'INSERT INTO reviews (customer_name, rating, review_text, customer_photo, travel_destination, review_date, status) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(customerName, rating, reviewText, photo, travelDest, reviewDate, status);
    logActivity(req.admin, 'ADD_REVIEW', 'review', info.lastInsertRowid, customerName);
  }
  res.redirect('/admin/reviews?saved=1');
});

router.post('/reviews/:id/status', verifyCsrf, (req, res) => {
  const db = getDb();
  const status = ['pending', 'approved', 'hidden'].includes(req.body.status) ? req.body.status : 'hidden';
  db.prepare("UPDATE reviews SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, Number(req.params.id));
  res.redirect('/admin/reviews?saved=1');
});

router.post('/reviews/:id/delete', verifyCsrf, (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM reviews WHERE id = ?').run(Number(req.params.id));
  res.redirect('/admin/reviews?saved=1');
});

// ==========================================
// 10. BLOG MANAGEMENT
// ==========================================
router.get('/blog', (req, res) => {
  const db = getDb();
  const posts = db.prepare('SELECT * FROM blog_posts ORDER BY id DESC').all();
  renderAdmin(res, 'admin/blog', {
    pageTitle: 'Blog Management | Milvora Admin',
    activeNav: 'blog',
    posts,
    editPost: req.query.edit ? db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(Number(req.query.edit)) : null,
    flashSuccess: req.query.saved ? 'Blog article saved.' : null,
  });
});

router.post('/blog/save', handleUpload(uploadImage.single('featured_image_file'), '/admin/blog'), verifyCsrf, (req, res) => {
  const db = getDb();
  const id = Number(req.body.id) || null;
  const title = cleanText(req.body.title, 200);
  const category = BLOG_CATEGORIES.includes(req.body.category) ? req.body.category : 'Travel Tips';
  const excerpt = cleanText(req.body.excerpt, 500);
  const content = cleanMultiline(req.body.content, 20000);
  const isPublished = req.body.is_published === '1' ? 1 : 0;

  if (title.length < 3 || content.length < 10) {
    return res.redirect('/admin/blog?err=' + encodeURIComponent('Article title and content are required.'));
  }

  let featuredImage = cleanText(req.body.existing_featured_image, 300) || '/images/exp-luxury-stay.jpg';
  if (req.file) featuredImage = `/uploads/images/${req.file.filename}`;

  let slug = slugify(req.body.slug || title);
  if (!slug) slug = `article-${Date.now()}`;

  if (id) {
    db.prepare(
      "UPDATE blog_posts SET slug = ?, title = ?, category = ?, excerpt = ?, content = ?, featured_image = ?, is_published = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(slug, title, category, excerpt, content, featuredImage, isPublished, id);
    logActivity(req.admin, 'UPDATE_BLOG', 'blog', id, title);
  } else if (title && content) {
    const exists = db.prepare('SELECT id FROM blog_posts WHERE slug = ?').get(slug);
    if (exists) slug = `${slug}-${Date.now().toString().slice(-3)}`;
    const info = db
      .prepare(
        'INSERT INTO blog_posts (slug, title, category, excerpt, content, featured_image, is_published) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(slug, title, category, excerpt || content.slice(0, 160), content, featuredImage, isPublished);
    logActivity(req.admin, 'CREATE_BLOG', 'blog', info.lastInsertRowid, title);
  }

  res.redirect('/admin/blog?saved=1');
});

router.post('/blog/:id/delete', verifyCsrf, (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM blog_posts WHERE id = ?').run(Number(req.params.id));
  res.redirect('/admin/blog?saved=1');
});

// ==========================================
// 11. WEBSITE CONTENT & FAQ MANAGEMENT
// ==========================================
router.get('/content', (req, res) => {
  const db = getDb();
  const content = getContentMap();
  const faqs = db.prepare('SELECT * FROM faqs ORDER BY sort_order ASC, id ASC').all();
  renderAdmin(res, 'admin/content', {
    pageTitle: 'Website Content Management | Milvora Admin',
    activeNav: 'content',
    content,
    faqs,
    flashSuccess: req.query.saved ? 'Content updated successfully.' : null,
  });
});

router.post('/content/save', verifyCsrf, (req, res) => {
  const db = getDb();
  const sectionKey = cleanText(req.body.section_key, 80);
  const title = cleanText(req.body.title, 300);
  const subtitle = cleanText(req.body.subtitle, 400);
  const body = cleanMultiline(req.body.body, 20000);
  const ctaText = cleanText(req.body.cta_text, 100);
  const ctaLink = cleanText(req.body.cta_link, 200);

  if (sectionKey) {
    db.prepare(
      `INSERT INTO site_content (section_key, title, subtitle, body, cta_text, cta_link, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(section_key) DO UPDATE SET
        title = excluded.title,
        subtitle = excluded.subtitle,
        body = excluded.body,
        cta_text = excluded.cta_text,
        cta_link = excluded.cta_link,
        updated_at = datetime('now')`
    ).run(sectionKey, title, subtitle, body, ctaText, ctaLink);
    logActivity(req.admin, 'UPDATE_CONTENT', 'content', sectionKey, title);
  }
  res.redirect('/admin/content?saved=1');
});

router.post('/content/faq/save', verifyCsrf, (req, res) => {
  const db = getDb();
  const id = Number(req.body.id) || null;
  const question = cleanText(req.body.question, 300);
  const answer = cleanMultiline(req.body.answer, 3000);
  const category = cleanText(req.body.category, 80) || 'General';
  const sortOrder = parseInt(req.body.sort_order || '10', 10) || 10;

  if (question.length < 5 || answer.length < 5) {
    return res.redirect('/admin/content?err=' + encodeURIComponent('Both FAQ question and answer are required.'));
  }
  if (id) {
    db.prepare('UPDATE faqs SET question = ?, answer = ?, category = ?, sort_order = ? WHERE id = ?').run(question, answer, category, sortOrder, id);
  } else {
    db.prepare('INSERT INTO faqs (question, answer, category, sort_order) VALUES (?, ?, ?, ?)').run(question, answer, category, sortOrder);
  }
  res.redirect('/admin/content?saved=1');
});

router.post('/content/faq/:id/delete', verifyCsrf, (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM faqs WHERE id = ?').run(Number(req.params.id));
  res.redirect('/admin/content?saved=1');
});

// ==========================================
// 12. WEBSITE SETTINGS & ADMIN SECURITY
// ==========================================
router.get('/settings', (req, res) => {
  const mailCfg = getMailConfig();
  renderAdmin(res, 'admin/settings', {
    pageTitle: 'Website Settings | Milvora Admin',
    activeNav: 'settings',
    mailCfg,
    flashSuccess: req.query.saved ? 'Website settings saved.' : req.query.pw ? 'Administrator password changed.' : null,
    flashError: req.query.err ? cleanText(req.query.err, 200) : null,
  });
});

const brandUploads = uploadBrand.fields([
  { name: 'logo_file', maxCount: 1 },
  { name: 'founder_photo_file', maxCount: 1 },
  { name: 'hero_image_file', maxCount: 1 },
]);

router.post('/settings/save', handleUpload(brandUploads, '/admin/settings'), verifyCsrf, (req, res) => {
  const db = getDb();
  const editableKeys = [
    'company_name',
    'tagline',
    'telephone_primary',
    'telephone_secondary',
    'whatsapp_number',
    'whatsapp_url',
    'email_primary',
    'office_address',
    'google_maps_url',
    'business_hours',
    'facebook_url',
    'instagram_url',
    'tiktok_url',
    'supported_currencies',
    'default_currency',
    'payment_instructions',
    'ga_measurement_id',
    'smtp_host',
    'smtp_port',
    'smtp_user',
    'admin_notification_email',
    'meta_title_suffix',
    'meta_description_default',
  ];

  const upsert = db.prepare(
    "INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')"
  );

  for (const key of editableKeys) {
    if (req.body[key] !== undefined) {
      upsert.run(key, cleanMultiline(req.body[key], 2000));
    }
  }

  if (req.body.reset_logo_placeholder === '1') {
    upsert.run('logo_url', '');
    upsert.run('logo_is_placeholder', '1');
  } else if (req.files && req.files.logo_file && req.files.logo_file[0]) {
    upsert.run('logo_url', `/uploads/brand/${req.files.logo_file[0].filename}`);
    upsert.run('logo_is_placeholder', '0');
  }

  if (req.body.reset_founder_placeholder === '1') {
    upsert.run('founder_photo_url', '/images/founder-placeholder.svg');
  } else if (req.files && req.files.founder_photo_file && req.files.founder_photo_file[0]) {
    upsert.run('founder_photo_url', `/uploads/brand/${req.files.founder_photo_file[0].filename}`);
  }

  if (req.files && req.files.hero_image_file && req.files.hero_image_file[0]) {
    upsert.run('hero_image_url', `/uploads/brand/${req.files.hero_image_file[0].filename}`);
  }

  logActivity(req.admin, 'UPDATE_SETTINGS', 'settings', 'site', 'Updated website brand & configuration settings');
  res.redirect('/admin/settings?saved=1');
});

router.post('/settings/change-password', verifyCsrf, (req, res) => {
  const db = getDb();
  const currentPw = String(req.body.current_password || '');
  const newPw = String(req.body.new_password || '');
  const confirmPw = String(req.body.confirm_password || '');

  const admin = db.prepare('SELECT * FROM admins WHERE id = ?').get(req.admin.id);
  if (!admin || !verifyPassword(currentPw, admin.password_hash)) {
    return res.redirect('/admin/settings?err=' + encodeURIComponent('Current password is incorrect.'));
  }
  if (newPw !== confirmPw) {
    return res.redirect('/admin/settings?err=' + encodeURIComponent('New passwords do not match.'));
  }
  const pwErr = validateStrongPassword(newPw);
  if (pwErr) {
    return res.redirect('/admin/settings?err=' + encodeURIComponent(pwErr));
  }

  const hash = hashPassword(newPw);
  db.prepare("UPDATE admins SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(hash, admin.id);
  logActivity(req.admin, 'CHANGE_PASSWORD', 'admin', admin.id, 'Administrator changed password');
  res.redirect('/admin/settings?pw=1');
});

module.exports = router;
