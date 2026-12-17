const express = require('express');
const crypto = require('node:crypto');
const env = require('../config/env');
const { getDb } = require('../db/database');
const { PACKAGE_CATEGORIES, BLOG_CATEGORIES } = require('../db/seed');
const {
  verifyCsrf,
  cleanText,
  cleanMultiline,
  isValidEmail,
  hashIp,
  inquiryLimiter,
} = require('../middleware/security');
const {
  getSettingsMap,
  getContentMap,
  safeJsonParse,
  formatPackagePrice,
  buildWhatsAppLink,
} = require('../utils/helpers');
const { sendInquiryNotification } = require('../utils/mailer');

const router = express.Router();

function loadSharedPublicData() {
  const db = getDb();
  const settings = getSettingsMap();
  const content = getContentMap();
  const services = db.prepare('SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order ASC').all();
  const destinations = db.prepare('SELECT * FROM destinations WHERE is_active = 1 ORDER BY sort_order ASC').all();
  return { settings, content, services, destinations };
}

function renderPublic(res, view, data = {}) {
  const shared = loadSharedPublicData();
  return res.render(view, {
    ...shared,
    formatPackagePrice,
    buildWhatsAppLink,
    safeJsonParse,
    PACKAGE_CATEGORIES,
    BLOG_CATEGORIES,
    siteUrl: env.SITE_URL,
    ...data,
  });
}

// Language switch (EN / SI ready architecture)
router.get('/lang/:code', (req, res) => {
  const code = req.params.code === 'si' ? 'si' : 'en';
  res.cookie('milvora_lang', code, {
    httpOnly: false,
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60 * 24 * 180,
    path: '/',
  });
  const back = req.get('Referer');
  if (back) {
    try {
      const parsed = new URL(back);
      if (parsed.host === req.get('host')) {
        return res.redirect(parsed.pathname + parsed.search);
      }
    } catch {
      // ignore malformed referer
    }
  }
  res.redirect('/');
});

// 1. HOME PAGE
router.get('/', (req, res) => {
  const db = getDb();
  const featuredPackages = db
    .prepare(
      `SELECT p.*, d.name as destination_name, d.slug as destination_slug
       FROM packages p
       LEFT JOIN destinations d ON p.destination_id = d.id
       WHERE p.is_published = 1
       ORDER BY p.is_featured DESC, p.created_at DESC
       LIMIT 6`
    )
    .all();

  const galleryHighlights = db
    .prepare("SELECT * FROM gallery_items WHERE is_published = 1 AND media_type = 'image' ORDER BY sort_order ASC, id DESC LIMIT 6")
    .all();

  const approvedReviews = db
    .prepare("SELECT * FROM reviews WHERE status = 'approved' ORDER BY id DESC LIMIT 6")
    .all();

  const blogHighlights = db
    .prepare('SELECT * FROM blog_posts WHERE is_published = 1 ORDER BY published_at DESC LIMIT 3')
    .all();

  renderPublic(res, 'pages/home', {
    pageTitle: 'Milvora Travels & Tours | Travel Beyond Boundaries',
    metaDescription:
      'Milvora Travels & Tours — Trusted international travel agency in Sri Lanka offering personalized tour packages, flight ticketing, hotel reservations, visa guidance, and 24/7 online customer support.',
    canonicalPath: '/',
    featuredPackages,
    galleryHighlights,
    approvedReviews,
    blogHighlights,
  });
});

// 2. ABOUT US
router.get('/about', (req, res) => {
  renderPublic(res, 'pages/about', {
    pageTitle: 'About Us | Milvora Travels & Tours',
    metaDescription:
      'Learn about Milvora Travels & Tours — our travel philosophy, founder leadership, accessible personalized holiday planning, and 24/7 customer care.',
    canonicalPath: '/about',
  });
});

// 3. OUR FOUNDER
router.get('/founder', (req, res) => {
  renderPublic(res, 'pages/founder', {
    pageTitle: 'Our Founder — Milinda Gunasekare | Milvora Travels & Tours',
    metaDescription:
      'Meet Milinda Gunasekare, Founder & Managing Director of Milvora Travels & Tours — Special Degree in Travel & Tourism Management and over five years of industry experience.',
    canonicalPath: '/founder',
  });
});

// 4. OUR TEAM
router.get('/team', (req, res) => {
  const db = getDb();
  const teamMembers = db
    .prepare('SELECT * FROM staff_members WHERE is_published = 1 ORDER BY sort_order ASC, id ASC')
    .all();

  renderPublic(res, 'pages/team', {
    pageTitle: 'Our Team | Milvora Travels & Tours',
    metaDescription:
      'Meet the leadership and travel specialist roles at Milvora Travels & Tours dedicated to treating every traveller like family.',
    canonicalPath: '/team',
    teamMembers,
  });
});

// 5. VISION, MISSION & CORE VALUES
router.get('/vision-mission', (req, res) => {
  renderPublic(res, 'pages/vision-mission', {
    pageTitle: 'Vision, Mission & Core Values | Milvora Travels & Tours',
    metaDescription:
      'Discover the vision, mission, and core values of Accessibility, Personalization, Trust, and Excellence at Milvora Travels & Tours.',
    canonicalPath: '/vision-mission',
  });
});

// 6. OUR SERVICES
router.get('/services', (req, res) => {
  renderPublic(res, 'pages/services', {
    pageTitle: 'Our Services | Milvora Travels & Tours',
    metaDescription:
      'Explore our 12 official travel services including Flight Ticketing, International Tour Packages, Hotel Reservations, Visa Assistance, Airport Transfers, Honeymoons, and Travel Consultation.',
    canonicalPath: '/services',
  });
});

// 7. DESTINATIONS (8 Confirmed Outbound Destinations)
router.get('/destinations', (req, res) => {
  const db = getDb();
  const pkgCounts = db
    .prepare('SELECT destination_id, COUNT(*) as cnt FROM packages WHERE is_published = 1 GROUP BY destination_id')
    .all();
  const countMap = Object.fromEntries(pkgCounts.map((r) => [r.destination_id, r.cnt]));

  renderPublic(res, 'pages/destinations', {
    pageTitle: 'International Destinations | Milvora Travels & Tours',
    metaDescription:
      'Explore our 8 confirmed outbound international destinations: Thailand, Malaysia, Singapore, Dubai / UAE, Vietnam, Maldives, Indonesia / Bali, and India.',
    canonicalPath: '/destinations',
    countMap,
  });
});

// DESTINATION DETAILS
router.get('/destinations/:slug', (req, res) => {
  const db = getDb();
  const destination = db
    .prepare('SELECT * FROM destinations WHERE slug = ? AND is_active = 1')
    .get(req.params.slug);

  if (!destination) {
    return res.status(404).render('pages/error', {
      ...loadSharedPublicData(),
      formatPackagePrice,
      buildWhatsAppLink,
      safeJsonParse,
      siteUrl: env.SITE_URL,
      pageTitle: 'Destination Not Found | Milvora Travels & Tours',
      metaDescription: 'The requested destination could not be found.',
      canonicalPath: req.originalUrl,
      statusCode: 404,
      message: 'We could not find the requested destination. Please explore our confirmed outbound destinations below.',
    });
  }

  const relatedPackages = db
    .prepare('SELECT * FROM packages WHERE destination_id = ? AND is_published = 1 ORDER BY is_featured DESC, id DESC')
    .all(destination.id);

  renderPublic(res, 'pages/destination-detail', {
    pageTitle: `${destination.name} Tour Packages & Holidays | Milvora Travels & Tours`,
    metaDescription: destination.description.slice(0, 155),
    canonicalPath: `/destinations/${destination.slug}`,
    destination,
    relatedPackages,
  });
});

// 8. TOUR PACKAGES
router.get('/packages', (req, res) => {
  const db = getDb();
  const selectedCategory = cleanText(req.query.category || '', 100);
  const selectedDest = cleanText(req.query.destination || '', 100);
  const searchQuery = cleanText(req.query.q || '', 100);

  let sql = `
    SELECT p.*, d.name as destination_name, d.slug as destination_slug
    FROM packages p
    LEFT JOIN destinations d ON p.destination_id = d.id
    WHERE p.is_published = 1
  `;
  const params = [];

  if (selectedCategory) {
    sql += ' AND p.category = ?';
    params.push(selectedCategory);
  }
  if (selectedDest) {
    sql += ' AND d.slug = ?';
    params.push(selectedDest);
  }
  if (searchQuery) {
    sql += ' AND (p.title LIKE ? OR p.short_description LIKE ? OR d.name LIKE ?)';
    const like = `%${searchQuery}%`;
    params.push(like, like, like);
  }
  sql += ' ORDER BY p.is_featured DESC, p.id DESC';

  const packages = db.prepare(sql).all(...params);

  renderPublic(res, 'pages/packages', {
    pageTitle: 'Tour Packages | Milvora Travels & Tours',
    metaDescription:
      'Browse international, customized, honeymoon, family, group, and adventure tour packages by Milvora Travels & Tours.',
    canonicalPath: '/packages',
    packages,
    selectedCategory,
    selectedDest,
    searchQuery,
  });
});

// 9. PACKAGE DETAILS
router.get('/packages/:slug', (req, res) => {
  const db = getDb();
  const pkg = db
    .prepare(
      `SELECT p.*, d.name as destination_name, d.slug as destination_slug
       FROM packages p
       LEFT JOIN destinations d ON p.destination_id = d.id
       WHERE p.slug = ? AND p.is_published = 1`
    )
    .get(req.params.slug);

  if (!pkg) {
    return res.status(404).render('pages/error', {
      ...loadSharedPublicData(),
      formatPackagePrice,
      buildWhatsAppLink,
      safeJsonParse,
      siteUrl: env.SITE_URL,
      pageTitle: 'Package Not Found | Milvora Travels & Tours',
      metaDescription: 'The requested tour package could not be found.',
      canonicalPath: req.originalUrl,
      statusCode: 404,
      message: 'The requested tour package is unavailable or has been unpublished.',
    });
  }

  const relatedPackages = db
    .prepare(
      `SELECT p.*, d.name as destination_name
       FROM packages p
       LEFT JOIN destinations d ON p.destination_id = d.id
       WHERE p.is_published = 1 AND p.id != ?
       ORDER BY (p.destination_id = ?) DESC, p.is_featured DESC
       LIMIT 3`
    )
    .all(pkg.id, pkg.destination_id || 0);

  renderPublic(res, 'pages/package-detail', {
    pageTitle: `${pkg.title} | Milvora Travels & Tours`,
    metaDescription: pkg.short_description.slice(0, 155),
    canonicalPath: `/packages/${pkg.slug}`,
    pkg,
    relatedPackages,
  });
});

// 10. TRAVEL GALLERY
router.get('/gallery', (req, res) => {
  const db = getDb();
  const selectedCategory = cleanText(req.query.category || '', 60);
  const items = selectedCategory
    ? db
        .prepare("SELECT * FROM gallery_items WHERE is_published = 1 AND media_type = 'image' AND category = ? ORDER BY sort_order ASC, id DESC")
        .all(selectedCategory)
    : db
        .prepare("SELECT * FROM gallery_items WHERE is_published = 1 AND media_type = 'image' ORDER BY sort_order ASC, id DESC")
        .all();

  const categories = db
    .prepare("SELECT DISTINCT category FROM gallery_items WHERE is_published = 1 AND media_type = 'image' ORDER BY category ASC")
    .all()
    .map((r) => r.category);

  renderPublic(res, 'pages/gallery', {
    pageTitle: 'Travel Gallery | Milvora Travels & Tours',
    metaDescription:
      'Explore destination inspiration and luxury travel showcase visuals curated by Milvora Travels & Tours.',
    canonicalPath: '/gallery',
    items,
    categories,
    selectedCategory,
  });
});

// 11. TRAVEL VIDEOS
router.get('/videos', (req, res) => {
  const db = getDb();
  const videos = db
    .prepare("SELECT * FROM gallery_items WHERE is_published = 1 AND media_type = 'video' ORDER BY sort_order ASC, id DESC")
    .all();

  renderPublic(res, 'pages/videos', {
    pageTitle: 'Travel Videos | Milvora Travels & Tours',
    metaDescription:
      'Watch destination highlights and travel showcase videos from Milvora Travels & Tours.',
    canonicalPath: '/videos',
    videos,
  });
});

// 12. CUSTOMER REVIEWS
router.get('/reviews', (req, res) => {
  const db = getDb();
  const reviews = db
    .prepare("SELECT * FROM reviews WHERE status = 'approved' ORDER BY id DESC")
    .all();

  renderPublic(res, 'pages/reviews', {
    pageTitle: 'Customer Reviews & Testimonials | Milvora Travels & Tours',
    metaDescription:
      'Verified customer testimonials and travel feedback for Milvora Travels & Tours.',
    canonicalPath: '/reviews',
    reviews,
  });
});

// 13. TRAVEL BLOG & GUIDES
router.get('/blog', (req, res) => {
  const db = getDb();
  const selectedCategory = cleanText(req.query.category || '', 80);
  const posts = selectedCategory
    ? db
        .prepare('SELECT * FROM blog_posts WHERE is_published = 1 AND category = ? ORDER BY published_at DESC')
        .all(selectedCategory)
    : db
        .prepare('SELECT * FROM blog_posts WHERE is_published = 1 ORDER BY published_at DESC')
        .all();

  renderPublic(res, 'pages/blog', {
    pageTitle: 'Travel Blog & Guides | Milvora Travels & Tours',
    metaDescription:
      'Practical travel tips, destination guides, pre-departure checklists, and holiday inspiration from Milvora Travels & Tours.',
    canonicalPath: '/blog',
    posts,
    selectedCategory,
  });
});

router.get('/blog/:slug', (req, res) => {
  const db = getDb();
  const post = db
    .prepare('SELECT * FROM blog_posts WHERE slug = ? AND is_published = 1')
    .get(req.params.slug);

  if (!post) {
    return res.status(404).render('pages/error', {
      ...loadSharedPublicData(),
      formatPackagePrice,
      buildWhatsAppLink,
      safeJsonParse,
      siteUrl: env.SITE_URL,
      pageTitle: 'Article Not Found | Milvora Travels & Tours',
      metaDescription: 'The requested article could not be found.',
      canonicalPath: req.originalUrl,
      statusCode: 404,
      message: 'The requested travel guide article could not be found.',
    });
  }

  const relatedPosts = db
    .prepare('SELECT * FROM blog_posts WHERE is_published = 1 AND id != ? ORDER BY published_at DESC LIMIT 3')
    .all(post.id);

  renderPublic(res, 'pages/blog-detail', {
    pageTitle: `${post.title} | Milvora Travel Blog`,
    metaDescription: post.excerpt.slice(0, 155),
    canonicalPath: `/blog/${post.slug}`,
    post,
    relatedPosts,
  });
});

// 14. FAQ
router.get('/faq', (req, res) => {
  const db = getDb();
  const faqs = db
    .prepare('SELECT * FROM faqs WHERE is_published = 1 ORDER BY sort_order ASC, id ASC')
    .all();

  renderPublic(res, 'pages/faq', {
    pageTitle: 'Frequently Asked Questions | Milvora Travels & Tours',
    metaDescription:
      'Answers to common questions about online travel inquiries, pricing in LKR/USD, manual bank transfer arrangements, destinations, and support.',
    canonicalPath: '/faq',
    faqs,
  });
});

// 15. CONTACT US
router.get('/contact', (req, res) => {
  renderPublic(res, 'pages/contact', {
    pageTitle: 'Contact Us | Milvora Travels & Tours',
    metaDescription:
      'Contact Milvora Travels & Tours in Keppetipola, Badulla, Sri Lanka. 24/7 Online Customer Support via WhatsApp (+94 75 910 5859), Phone (+94 701 300 123), or Email.',
    canonicalPath: '/contact',
    contactSuccess: req.query.sent === '1',
    contactRef: cleanText(req.query.ref || '', 30),
    formError: null,
  });
});

// 16. ONLINE INQUIRY PAGE
router.get('/inquire', (req, res) => {
  const db = getDb();
  const allPackages = db
    .prepare('SELECT id, title, slug, destination_id FROM packages WHERE is_published = 1 ORDER BY title ASC')
    .all();

  const preselectDest = cleanText(req.query.destination || '', 120);
  const preselectPkgId = Number(req.query.packageId) || 0;
  const preselectService = cleanText(req.query.service || '', 120);

  let successInquiry = null;
  if (req.query.submitted === '1' && req.query.ref) {
    const ref = cleanText(req.query.ref, 40);
    // Only show safe confirmation summary (reference code & destination, no exposed PII list)
    const row = db
      .prepare('SELECT reference_code, destination, package_title_snapshot, created_at FROM inquiries WHERE reference_code = ?')
      .get(ref);
    if (row) successInquiry = row;
  }

  renderPublic(res, 'pages/inquire', {
    pageTitle: 'Online Travel Inquiry | Milvora Travels & Tours',
    metaDescription:
      'Submit an online travel inquiry to Milvora Travels & Tours for personalized tour packages, flights, hotels, and visa assistance.',
    canonicalPath: '/inquire',
    allPackages,
    preselectDest,
    preselectPkgId,
    preselectService,
    successInquiry,
    formError: null,
    formValues: {},
  });
});

// INQUIRY FORM SUBMISSION (POST /inquire & POST /contact)
async function handleInquirySubmission(req, res, isContactPage = false) {
  const db = getDb();
  const backView = isContactPage ? 'pages/contact' : 'pages/inquire';

  // Spam protection: honeypot & minimal form fill check
  if (req.body.website_url && String(req.body.website_url).trim() !== '') {
    return res.redirect(isContactPage ? '/contact?sent=1' : '/inquire?submitted=1');
  }

  const fullName = cleanText(req.body.full_name, 120);
  const email = cleanText(req.body.email, 160).toLowerCase();
  const phoneWhatsapp = cleanText(req.body.phone_whatsapp, 60);
  const destination = cleanText(req.body.destination, 120);
  const packageIdRaw = Number(req.body.package_id) || null;
  const serviceInterest = cleanText(req.body.service_interest, 120);
  const preferredDate = cleanText(req.body.preferred_travel_date, 40);
  const adults = Math.max(0, Math.min(200, parseInt(req.body.adults || '1', 10) || 1));
  const children = Math.max(0, Math.min(200, parseInt(req.body.children || '0', 10) || 0));
  const totalTravellers = Math.max(1, Math.min(400, parseInt(req.body.total_travellers || String(adults + children), 10) || adults + children || 1));
  const estimatedBudget = cleanText(req.body.estimated_budget, 60);
  const currency = req.body.currency === 'LKR' ? 'LKR' : 'USD';
  const additionalRequirements = cleanMultiline(req.body.additional_requirements, 3000);

  const errors = [];
  if (fullName.length < 2) errors.push('Please enter your full name.');
  if (!isValidEmail(email)) errors.push('Please enter a valid email address.');
  if (phoneWhatsapp.length < 7) errors.push('Please enter a valid contact or WhatsApp number.');

  if (errors.length > 0) {
    const allPackages = db
      .prepare('SELECT id, title, slug, destination_id FROM packages WHERE is_published = 1 ORDER BY title ASC')
      .all();
    return res.status(400).render(backView, {
      ...loadSharedPublicData(),
      formatPackagePrice,
      buildWhatsAppLink,
      safeJsonParse,
      PACKAGE_CATEGORIES,
      BLOG_CATEGORIES,
      siteUrl: env.SITE_URL,
      pageTitle: isContactPage ? 'Contact Us | Milvora Travels & Tours' : 'Online Travel Inquiry | Milvora Travels & Tours',
      metaDescription: 'Please check the form details and resubmit.',
      canonicalPath: isContactPage ? '/contact' : '/inquire',
      allPackages,
      preselectDest: destination,
      preselectPkgId: packageIdRaw || 0,
      preselectService: serviceInterest,
      successInquiry: null,
      contactSuccess: false,
      contactRef: '',
      formError: errors.join(' '),
      formValues: req.body,
    });
  }

  let pkgTitle = '';
  let validPkgId = null;
  if (packageIdRaw) {
    const pkgRow = db.prepare('SELECT id, title FROM packages WHERE id = ? AND is_published = 1').get(packageIdRaw);
    if (pkgRow) {
      validPkgId = pkgRow.id;
      pkgTitle = pkgRow.title;
    }
  }

  const refCode = `MLV-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const ipHash = hashIp(req.ip);

  const info = db
    .prepare(
      `INSERT INTO inquiries (
        reference_code, full_name, email, phone_whatsapp, destination,
        package_id, package_title_snapshot, service_interest, preferred_travel_date,
        total_travellers, adults, children, estimated_budget, currency,
        additional_requirements, status, source_page, ip_hash
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New', ?, ?)`
    )
    .run(
      refCode,
      fullName,
      email,
      phoneWhatsapp,
      destination,
      validPkgId,
      pkgTitle,
      serviceInterest,
      preferredDate,
      totalTravellers,
      adults,
      children,
      estimatedBudget,
      currency,
      additionalRequirements,
      isContactPage ? 'contact-page' : 'online-inquiry',
      ipHash
    );

  const inquiryId = info.lastInsertRowid;

  db.prepare(
    'INSERT INTO inquiry_notes (inquiry_id, admin_id, admin_name, note, status_from, status_to) VALUES (?, NULL, ?, ?, ?, ?)'
  ).run(inquiryId, 'System', `Inquiry submitted via ${isContactPage ? 'Contact Form' : 'Online Inquiry Form'}.`, '', 'New');

  const savedInquiry = db.prepare('SELECT * FROM inquiries WHERE id = ?').get(inquiryId);
  // Fire notification asynchronously without blocking customer confirmation
  sendInquiryNotification(savedInquiry).catch(() => {});

  if (isContactPage) {
    return res.redirect(`/contact?sent=1&ref=${encodeURIComponent(refCode)}`);
  }
  return res.redirect(`/inquire?submitted=1&ref=${encodeURIComponent(refCode)}`);
}

router.post('/inquire', inquiryLimiter, verifyCsrf, (req, res) => handleInquirySubmission(req, res, false));
router.post('/contact', inquiryLimiter, verifyCsrf, (req, res) => handleInquirySubmission(req, res, true));

// 17-22. POLICY & CAREERS PAGES
const policyRoutes = [
  { path: '/privacy-policy', key: 'policy_privacy', title: 'Privacy Policy | Milvora Travels & Tours' },
  { path: '/terms-and-conditions', key: 'policy_terms', title: 'Terms & Conditions | Milvora Travels & Tours' },
  { path: '/booking-terms', key: 'policy_booking', title: 'Booking Terms & Conditions | Milvora Travels & Tours' },
  { path: '/cancellation-policy', key: 'policy_cancellation', title: 'Cancellation & Refund Policy | Milvora Travels & Tours' },
  { path: '/cookie-policy', key: 'policy_cookie', title: 'Cookie Policy | Milvora Travels & Tours' },
  { path: '/careers', key: 'careers_page', title: 'Careers / Join Our Team | Milvora Travels & Tours' },
];

for (const pr of policyRoutes) {
  router.get(pr.path, (req, res) => {
    const content = getContentMap();
    const doc = content[pr.key] || { title: pr.title, subtitle: '', body: '' };
    renderPublic(res, 'pages/policy', {
      pageTitle: pr.title,
      metaDescription: `${doc.title} — Milvora Travels & Tours`,
      canonicalPath: pr.path,
      doc,
      isPolicy: pr.key.startsWith('policy_'),
    });
  });
}

// SEO: ROBOTS.TXT
router.get('/robots.txt', (_req, res) => {
  res.type('text/plain');
  res.send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /admin/',
      `Sitemap: ${env.SITE_URL}/sitemap.xml`,
    ].join('\n')
  );
});

// SEO: DYNAMIC XML SITEMAP
router.get('/sitemap.xml', (_req, res) => {
  const db = getDb();
  const staticPaths = [
    '/',
    '/about',
    '/founder',
    '/team',
    '/vision-mission',
    '/services',
    '/destinations',
    '/packages',
    '/gallery',
    '/videos',
    '/reviews',
    '/blog',
    '/faq',
    '/contact',
    '/inquire',
    '/careers',
    '/privacy-policy',
    '/terms-and-conditions',
    '/booking-terms',
    '/cancellation-policy',
    '/cookie-policy',
  ];

  const destinations = db.prepare('SELECT slug, updated_at FROM destinations WHERE is_active = 1').all();
  const packages = db.prepare('SELECT slug, updated_at FROM packages WHERE is_published = 1').all();
  const posts = db.prepare('SELECT slug, updated_at FROM blog_posts WHERE is_published = 1').all();

  const urls = [];
  for (const p of staticPaths) {
    urls.push({ loc: `${env.SITE_URL}${p}`, priority: p === '/' ? '1.0' : '0.8' });
  }
  for (const d of destinations) {
    urls.push({ loc: `${env.SITE_URL}/destinations/${d.slug}`, lastmod: d.updated_at?.slice(0, 10), priority: '0.8' });
  }
  for (const pkg of packages) {
    urls.push({ loc: `${env.SITE_URL}/packages/${pkg.slug}`, lastmod: pkg.updated_at?.slice(0, 10), priority: '0.9' });
  }
  for (const post of posts) {
    urls.push({ loc: `${env.SITE_URL}/blog/${post.slug}`, lastmod: post.updated_at?.slice(0, 10), priority: '0.7' });
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(
      (u) =>
        `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<priority>${u.priority}</priority></url>`
    ),
    '</urlset>',
  ].join('\n');

  res.type('application/xml').send(xml);
});

module.exports = router;
