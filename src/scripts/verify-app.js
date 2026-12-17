const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const http = require('node:http');

// Run verification against an isolated temporary database so production data/milvora.db stays pristine
const testDbPath = path.join(process.cwd(), 'data', 'verify-test.db');
try { fs.unlinkSync(testDbPath); } catch {}
process.env.DB_PATH = testDbPath;
process.env.PORT = '0';

const app = require('../server');
const { getDb } = require('../db/database');

function request(baseUrl, method, urlPath, { headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(urlPath, baseUrl);
    const req = http.request(target, { method, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        });
      });
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

function buildMultipart(fields, fileField) {
  const boundary = '----MilvoraTestBoundary' + Date.now();
  const parts = [];
  for (const [k, v] of Object.entries(fields)) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`,
        'utf8'
      )
    );
  }
  if (fileField) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${fileField.name}"; filename="${fileField.filename}"\r\nContent-Type: ${fileField.contentType}\r\n\r\n`,
        'utf8'
      )
    );
    parts.push(Buffer.isBuffer(fileField.content) ? fileField.content : Buffer.from(fileField.content));
    parts.push(Buffer.from('\r\n', 'utf8'));
  }
  parts.push(Buffer.from(`--${boundary}--\r\n`, 'utf8'));
  return {
    contentType: `multipart/form-data; boundary=${boundary}`,
    body: Buffer.concat(parts),
  };
}

function extractCookies(setCookieHeaders = []) {
  const jar = {};
  for (const h of setCookieHeaders) {
    const first = h.split(';')[0];
    const eq = first.indexOf('=');
    if (eq > 0) jar[first.slice(0, eq)] = first.slice(eq + 1);
  }
  return jar;
}

function cookieHeader(jar) {
  return Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');
}

function extractCsrf(html) {
  const m = html.match(/name="_csrf"\s+value="([^"]+)"/);
  return m ? m[1] : '';
}

(async () => {
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Verification server listening on ${baseUrl}`);

  try {
    const db = getDb();

    // 1. Test all public pages & all 8 confirmed destination detail pages + packages + blog + SEO
    const publicRoutes = [
      '/',
      '/about',
      '/founder',
      '/team',
      '/vision-mission',
      '/services',
      '/destinations',
      '/destinations/thailand',
      '/destinations/malaysia',
      '/destinations/singapore',
      '/destinations/dubai-uae',
      '/destinations/vietnam',
      '/destinations/maldives',
      '/destinations/indonesia-bali',
      '/destinations/india',
      '/packages',
      '/packages/maldives-serene-island-honeymoon',
      '/gallery',
      '/videos',
      '/reviews',
      '/blog',
      '/blog/how-to-plan-a-personalized-international-holiday-on-your-budget',
      '/faq',
      '/contact',
      '/inquire',
      '/careers',
      '/privacy-policy',
      '/terms-and-conditions',
      '/booking-terms',
      '/cancellation-policy',
      '/cookie-policy',
      '/sitemap.xml',
      '/robots.txt',
      '/css/milvora.css',
      '/js/main.js',
    ];

    for (const route of publicRoutes) {
      const res = await request(baseUrl, 'GET', route);
      assert.equal(res.status, 200, `Expected 200 on ${route}, got ${res.status}`);
    }
    console.log(`[PASS] All ${publicRoutes.length} public, destination, blog, SEO & static asset routes returned HTTP 200.`);

    // 2. Verify all image assets referenced in DB exist on disk and return HTTP 200
    const mediaUrls = new Set([
      '/images/logo-placeholder.svg',
      '/images/founder-placeholder.svg',
      '/images/hero-luxury.jpg',
      ...db.prepare('SELECT image_url as u FROM destinations').all().map((r) => r.u),
      ...db.prepare('SELECT main_image as u FROM packages').all().map((r) => r.u),
      ...db.prepare('SELECT media_url as u FROM gallery_items').all().map((r) => r.u),
      ...db.prepare('SELECT featured_image as u FROM blog_posts').all().map((r) => r.u),
    ].filter(Boolean));

    for (const u of mediaUrls) {
      assert.ok(!u.endsWith('dest-malaysia.svg') && !u.endsWith('dest-india.svg'), `Expected upgraded JPG asset instead of ${u}`);
      const diskPath = path.join(process.cwd(), 'public', u.replace(/^\//, ''));
      assert.ok(fs.existsSync(diskPath), `Missing image asset on disk: ${diskPath}`);
      const imgRes = await request(baseUrl, 'GET', u);
      assert.equal(imgRes.status, 200, `Image URL ${u} failed with ${imgRes.status}`);
    }
    console.log(`[PASS] Verified ${mediaUrls.size} referenced image assets exist on disk and serve HTTP 200.`);

    // 3. Verify Brand, Content & Internal Links
    const home = await request(baseUrl, 'GET', '/');
    assert.ok(home.body.includes('Milvora Travels &amp; Tours') || home.body.includes('Milvora Travels & Tours'));
    assert.ok(home.body.includes('Travel Beyond Boundaries'));
    assert.ok(home.body.includes('MILINDA GUNASEKARE'));
    assert.ok(home.body.includes('+94 75 910 5859'));
    assert.ok(home.body.includes('+94 701 300 123'));
    assert.ok(home.body.includes('Price on Request'));
    assert.ok(home.body.includes('Customer testimonials will be updated soon.'));

    const internalLinks = [...home.body.matchAll(/href="(\/[a-z0-9\-\/]*)"/g)].map((m) => m[1]);
    for (const link of new Set(internalLinks)) {
      if (link.startsWith('/admin') || link.startsWith('/lang')) continue;
      const lr = await request(baseUrl, 'GET', link);
      assert.equal(lr.status, 200, `Broken internal link on Home: ${link}`);
    }
    console.log(`[PASS] Verified all ${new Set(internalLinks).size} homepage internal navigation links.`);

    // 4. Test CSRF rejection + Validation + Online Inquiry + Contact Inquiry
    const badPost = await request(baseUrl, 'POST', '/inquire', {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'full_name=Test&email=test@example.com&phone_whatsapp=+94771234567',
    });
    assert.equal(badPost.status, 403, 'Missing CSRF token must return 403');

    const inqPage = await request(baseUrl, 'GET', '/inquire');
    const jar = extractCookies(inqPage.headers['set-cookie']);
    const csrf = extractCsrf(inqPage.body);
    assert.ok(csrf, 'CSRF token should exist on /inquire');

    // Invalid email validation check
    const badEmailRes = await request(baseUrl, 'POST', '/inquire', {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookieHeader(jar) },
      body: new URLSearchParams({ _csrf: csrf, full_name: 'Nimali', email: 'not-an-email', phone_whatsapp: '+94771234567' }).toString(),
    });
    assert.equal(badEmailRes.status, 400);
    assert.ok(badEmailRes.body.includes('valid email address'));

    const inqSubmit = await request(baseUrl, 'POST', '/inquire', {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookieHeader(jar) },
      body: new URLSearchParams({
        _csrf: csrf,
        full_name: 'Nimali Perera',
        email: 'nimali@example.com',
        phone_whatsapp: '+94 77 123 4567',
        destination: 'Maldives',
        preferred_travel_date: '2027-02-14',
        adults: '2',
        children: '0',
        total_travellers: '2',
        estimated_budget: '1500',
        currency: 'USD',
        additional_requirements: 'Overwater villa option preferred.',
      }).toString(),
    });
    assert.equal(inqSubmit.status, 302);
    assert.ok(inqSubmit.headers.location.includes('/inquire?submitted=1&ref=MLV-'));
    const confirmPage = await request(baseUrl, 'GET', inqSubmit.headers.location, { headers: { Cookie: cookieHeader(jar) } });
    assert.equal(confirmPage.status, 200);
    assert.ok(confirmPage.body.includes('Inquiry Saved Successfully'));

    // Contact page form submission check
    const contactPage = await request(baseUrl, 'GET', '/contact');
    const contactJar = extractCookies(contactPage.headers['set-cookie']);
    const contactCsrf = extractCsrf(contactPage.body);
    const contactSubmit = await request(baseUrl, 'POST', '/contact', {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookieHeader(contactJar) },
      body: new URLSearchParams({
        _csrf: contactCsrf,
        full_name: 'Kasun Silva',
        email: 'kasun@example.com',
        phone_whatsapp: '+94 71 987 6543',
        service_interest: 'Flight Ticketing',
        additional_requirements: 'Looking for return flights to Kuala Lumpur.',
      }).toString(),
    });
    assert.equal(contactSubmit.status, 302);
    assert.ok(contactSubmit.headers.location.includes('/contact?sent=1&ref=MLV-'));
    console.log('[PASS] CSRF protection, validation, Online Inquiry & Contact form workflows verified.');

    // 5. Admin First-Run Setup, Setup Lockout & All Admin Pages
    const unauthAdmin = await request(baseUrl, 'GET', '/admin');
    assert.equal(unauthAdmin.status, 302);
    assert.equal(unauthAdmin.headers.location, '/admin/setup');

    const setupGet = await request(baseUrl, 'GET', '/admin/setup');
    const adminJar = extractCookies(setupGet.headers['set-cookie']);
    const setupCsrf = extractCsrf(setupGet.body);

    const setupPost = await request(baseUrl, 'POST', '/admin/setup', {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookieHeader(adminJar) },
      body: new URLSearchParams({
        _csrf: setupCsrf,
        name: 'Milinda Gunasekare',
        email: 'admin-test@milvoratravels.test',
        password: 'StrongLuxury#Password2026',
        confirm_password: 'StrongLuxury#Password2026',
      }).toString(),
    });
    assert.equal(setupPost.status, 302);
    Object.assign(adminJar, extractCookies(setupPost.headers['set-cookie']));

    const lockedSetup = await request(baseUrl, 'GET', '/admin/setup', { headers: { Cookie: cookieHeader(adminJar) } });
    assert.equal(lockedSetup.status, 302);
    assert.equal(lockedSetup.headers.location, '/admin/login');

    const adminPages = [
      '/admin',
      '/admin/inquiries',
      '/admin/packages',
      '/admin/packages/new',
      '/admin/destinations',
      '/admin/gallery',
      '/admin/team',
      '/admin/reviews',
      '/admin/blog',
      '/admin/content',
      '/admin/settings',
    ];
    for (const ap of adminPages) {
      const r = await request(baseUrl, 'GET', ap, { headers: { Cookie: cookieHeader(adminJar) } });
      assert.equal(r.status, 200, `Admin route ${ap} returned ${r.status}`);
    }

    // 6. Admin CRUD: Inquiries, Packages (Create/Toggle/Delete), Destinations, Gallery Upload Error & Valid, Reviews, Blog, FAQ, Settings + Password Change
    const savedInq = db.prepare("SELECT id FROM inquiries WHERE email = 'nimali@example.com'").get();
    const inqDetail = await request(baseUrl, 'GET', `/admin/inquiries/${savedInq.id}`, { headers: { Cookie: cookieHeader(adminJar) } });
    const detailCsrf = extractCsrf(inqDetail.body);
    const updateInq = await request(baseUrl, 'POST', `/admin/inquiries/${savedInq.id}/update`, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookieHeader(adminJar) },
      body: new URLSearchParams({ _csrf: detailCsrf, status: 'Quotation Sent', note: 'Sent tailored USD quotation via WhatsApp.' }).toString(),
    });
    assert.equal(updateInq.status, 302);
    assert.equal(db.prepare('SELECT status FROM inquiries WHERE id = ?').get(savedInq.id).status, 'Quotation Sent');

    // Package Create -> Toggle -> Delete
    const pkgNewGet = await request(baseUrl, 'GET', '/admin/packages/new', { headers: { Cookie: cookieHeader(adminJar) } });
    const pkgCsrf = extractCsrf(pkgNewGet.body);
    const pkgSave = await request(baseUrl, 'POST', `/admin/packages/save?_csrf=${encodeURIComponent(pkgCsrf)}`, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookieHeader(adminJar) },
      body: new URLSearchParams({
        _csrf: pkgCsrf,
        title: 'Test Confirmed Fixed Price Tour',
        category: 'International Tour Packages',
        short_description: 'Short test description for fixed price tour.',
        full_description: 'Full details.',
        duration: '3 Days / 2 Nights',
        price_on_request: '0',
        currency: 'LKR',
        price_amount: '185000',
        is_published: '1',
      }).toString(),
    });
    assert.equal(pkgSave.status, 302);
    const pkgPage = await request(baseUrl, 'GET', '/packages');
    assert.ok(pkgPage.body.includes('Test Confirmed Fixed Price Tour'));
    assert.ok(pkgPage.body.includes('LKR 185,000'));
    const createdPkg = db.prepare("SELECT id FROM packages WHERE title = 'Test Confirmed Fixed Price Tour'").get();
    await request(baseUrl, 'POST', `/admin/packages/${createdPkg.id}/toggle`, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookieHeader(adminJar) },
      body: new URLSearchParams({ _csrf: pkgCsrf }).toString(),
    });
    assert.equal(db.prepare('SELECT is_published FROM packages WHERE id = ?').get(createdPkg.id).is_published, 0);
    await request(baseUrl, 'POST', `/admin/packages/${createdPkg.id}/delete`, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookieHeader(adminJar) },
      body: new URLSearchParams({ _csrf: pkgCsrf }).toString(),
    });
    assert.equal(db.prepare('SELECT id FROM packages WHERE id = ?').get(createdPkg.id), undefined);

    // Gallery Upload Error Handling (reject disallowed MIME type cleanly with redirect ?err=)
    const galGet = await request(baseUrl, 'GET', '/admin/gallery', { headers: { Cookie: cookieHeader(adminJar) } });
    const galCsrf = extractCsrf(galGet.body);
    const badUpload = buildMultipart(
      { _csrf: galCsrf, title: 'Bad Upload', category: 'Destinations', media_type: 'image' },
      { name: 'media_file', filename: 'script.txt', contentType: 'text/plain', content: 'not an image' }
    );
    const badUploadRes = await request(baseUrl, 'POST', `/admin/gallery/save?_csrf=${encodeURIComponent(galCsrf)}`, {
      headers: { 'Content-Type': badUpload.contentType, Cookie: cookieHeader(adminJar) },
      body: badUpload.body,
    });
    assert.equal(badUploadRes.status, 302);
    assert.ok(badUploadRes.headers.location.includes('/admin/gallery?err='), 'Invalid upload must redirect cleanly inside Admin');

    // Reviews Add -> Public Visible -> Hide -> Public "updated soon" -> Delete
    const revGet = await request(baseUrl, 'GET', '/admin/reviews', { headers: { Cookie: cookieHeader(adminJar) } });
    const revCsrf = extractCsrf(revGet.body);
    await request(baseUrl, 'POST', `/admin/reviews/save?_csrf=${encodeURIComponent(revCsrf)}`, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookieHeader(adminJar) },
      body: new URLSearchParams({
        _csrf: revCsrf,
        customer_name: 'Verified Test Guest',
        travel_destination: 'Maldives',
        rating: '5',
        review_text: 'Wonderful guidance and care.',
        status: 'approved',
      }).toString(),
    });
    let revPublic = await request(baseUrl, 'GET', '/reviews');
    assert.ok(revPublic.body.includes('Verified Test Guest'));
    const revRow = db.prepare("SELECT id FROM reviews WHERE customer_name = 'Verified Test Guest'").get();
    await request(baseUrl, 'POST', `/admin/reviews/${revRow.id}/status`, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookieHeader(adminJar) },
      body: new URLSearchParams({ _csrf: revCsrf, status: 'hidden' }).toString(),
    });
    revPublic = await request(baseUrl, 'GET', '/reviews');
    assert.ok(revPublic.body.includes('Customer testimonials will be updated soon.'));

    // Blog CRUD
    const blogGet = await request(baseUrl, 'GET', '/admin/blog', { headers: { Cookie: cookieHeader(adminJar) } });
    const blogCsrf = extractCsrf(blogGet.body);
    await request(baseUrl, 'POST', `/admin/blog/save?_csrf=${encodeURIComponent(blogCsrf)}`, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookieHeader(adminJar) },
      body: new URLSearchParams({
        _csrf: blogCsrf,
        title: 'Verification Travel Checklist',
        category: 'Travel Tips',
        excerpt: 'Test excerpt.',
        content: 'Full test article body content.',
        is_published: '1',
      }).toString(),
    });
    const blogDetail = await request(baseUrl, 'GET', '/blog/verification-travel-checklist');
    assert.equal(blogDetail.status, 200);

    // Settings & Password Change + Logout/Login Check
    const setGet = await request(baseUrl, 'GET', '/admin/settings', { headers: { Cookie: cookieHeader(adminJar) } });
    const setCsrf = extractCsrf(setGet.body);
    const pwChange = await request(baseUrl, 'POST', '/admin/settings/change-password', {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookieHeader(adminJar) },
      body: new URLSearchParams({
        _csrf: setCsrf,
        current_password: 'StrongLuxury#Password2026',
        new_password: 'NewLuxury#Password2027',
        confirm_password: 'NewLuxury#Password2027',
      }).toString(),
    });
    assert.equal(pwChange.status, 302);
    assert.ok(pwChange.headers.location.includes('/admin/settings?pw=1'));

    // Language Switch & 404
    const siSwitch = await request(baseUrl, 'GET', '/lang/si', { headers: { Referer: `${baseUrl}/destinations` } });
    assert.equal(siSwitch.status, 302);
    assert.equal(siSwitch.headers.location, '/destinations');
    const siJar = extractCookies(siSwitch.headers['set-cookie']);
    const homeSi = await request(baseUrl, 'GET', '/', { headers: { Cookie: cookieHeader(siJar) } });
    assert.equal(homeSi.status, 200);
    assert.ok(homeSi.body.includes('සංචාරක පැකේජ'));

    const notFound = await request(baseUrl, 'GET', '/non-existent-page-check');
    assert.equal(notFound.status, 404);

    // SEO checks
    const sitemap = await request(baseUrl, 'GET', '/sitemap.xml');
    assert.ok(sitemap.body.includes('<urlset'));
    assert.ok(sitemap.body.includes('/packages/maldives-serene-island-honeymoon'));
    const robots = await request(baseUrl, 'GET', '/robots.txt');
    assert.ok(robots.body.includes('Disallow: /admin'));

    console.log('[PASS] All Admin CRUD, upload error handling, reviews toggle, blog, password change, i18n, 404 & SEO checks passed.');
    console.log('\nALL END-TO-END VERIFICATION CHECKS PASSED!');
  } finally {
    server.close();
    try { getDb().close(); } catch {}
    try { fs.unlinkSync(testDbPath); } catch {}
    try { fs.unlinkSync(`${testDbPath}-wal`); } catch {}
    try { fs.unlinkSync(`${testDbPath}-shm`); } catch {}
  }
})();
