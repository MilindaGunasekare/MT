const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');

const env = require('./config/env');
const { getDb } = require('./db/database');
const { seedDatabase } = require('./db/seed');
const { attachAdmin, ensureCsrf } = require('./middleware/security');
const { getSettingsMap, formatPackagePrice, buildWhatsAppLink, safeJsonParse } = require('./utils/helpers');
const publicRoutes = require('./routes/public');
const adminRoutes = require('./routes/admin');

// Initialize SQLite database & seed verified baseline data
getDb();
seedDatabase();

// Load i18n dictionaries
const locales = {
  en: JSON.parse(fs.readFileSync(path.join(__dirname, 'locales', 'en.json'), 'utf8')),
  si: JSON.parse(fs.readFileSync(path.join(__dirname, 'locales', 'si.json'), 'utf8')),
};

const app = express();
app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Security HTTP headers
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://www.googletagmanager.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://maps.gstatic.com', 'https://maps.googleapis.com'],
        mediaSrc: ["'self'", 'blob:'],
        frameSrc: ["'self'", 'https://www.google.com', 'https://maps.google.com'],
        connectSrc: ["'self'", 'https://www.google-analytics.com'],
        upgradeInsecureRequests: env.IS_PROD ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

app.use(cookieParser());
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(express.json({ limit: '1mb' }));

// Static public assets
app.use(
  express.static(path.join(env.ROOT_DIR, 'public'), {
    maxAge: env.IS_PROD ? '7d' : 0,
  })
);

// Language & shared view locals
app.use((req, res, next) => {
  const db = getDb();
  const langParam = req.query.lang === 'si' || req.query.lang === 'en' ? req.query.lang : null;
  const lang = langParam || (req.cookies && req.cookies.milvora_lang === 'si' ? 'si' : 'en');
  res.locals.lang = lang;
  res.locals.t = locales[lang] || locales.en;
  res.locals.currentPath = req.path;
  res.locals.canonicalPath = req.path;
  res.locals.siteUrl = env.SITE_URL;
  res.locals.settings = getSettingsMap();
  res.locals.destinations = db.prepare('SELECT * FROM destinations WHERE is_active = 1 ORDER BY sort_order ASC').all();
  res.locals.services = db.prepare('SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order ASC').all();
  res.locals.formatPackagePrice = formatPackagePrice;
  res.locals.buildWhatsAppLink = buildWhatsAppLink;
  res.locals.safeJsonParse = safeJsonParse;
  next();
});

app.use(attachAdmin);
app.use(ensureCsrf);

// Mount Routes
app.use('/admin', adminRoutes);
app.use('/', publicRoutes);

// 404 Handler
app.use((req, res) => {
  const db = getDb();
  const settings = getSettingsMap();
  const services = db.prepare('SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order ASC').all();
  const destinations = db.prepare('SELECT * FROM destinations WHERE is_active = 1 ORDER BY sort_order ASC').all();
  res.status(404).render('pages/error', {
    settings,
    services,
    destinations,
    formatPackagePrice,
    buildWhatsAppLink,
    safeJsonParse,
    siteUrl: env.SITE_URL,
    pageTitle: 'Page Not Found | Milvora Travels & Tours',
    metaDescription: 'The requested page could not be found.',
    canonicalPath: req.originalUrl,
    statusCode: 404,
    message: 'The page you requested could not be found. Please use the navigation menu to explore our services and destinations.',
  });
});

// Safe Global Error Handler (never leaks internal details)
app.use((err, req, res, _next) => {
  console.error('[Server Error]', err && err.message ? err.message : err);
  const status = err && err.status ? err.status : 500;
  try {
    const db = getDb();
    const settings = getSettingsMap();
    const services = db.prepare('SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order ASC').all();
    const destinations = db.prepare('SELECT * FROM destinations WHERE is_active = 1 ORDER BY sort_order ASC').all();
    res.status(status).render('pages/error', {
      settings,
      services,
      destinations,
      formatPackagePrice,
      buildWhatsAppLink,
      safeJsonParse,
      siteUrl: env.SITE_URL,
      pageTitle: 'Something Went Wrong | Milvora Travels & Tours',
      metaDescription: 'An unexpected error occurred.',
      canonicalPath: req.originalUrl,
      statusCode: status,
      message:
        err && err.message && err.message.startsWith('Unsupported file format')
          ? err.message
          : 'An unexpected error occurred while processing your request. Please try again or reach us via WhatsApp.',
    });
  } catch {
    res.status(status).send('An unexpected error occurred.');
  }
});

if (require.main === module) {
  app.listen(env.PORT, () => {
    console.log(`Milvora Travels & Tours server running on ${env.SITE_URL} (port ${env.PORT})`);
  });
}

module.exports = app;
