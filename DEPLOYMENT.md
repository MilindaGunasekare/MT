# Milvora Travels & Tours — Architecture, Security & Deployment Guide

## 1. Selected Technology Stack & Rationale

- **Runtime:** Node.js v26.14.0 LTS (`>=22.5.0`)
- **Web Framework:** Express.js (`express` 4.x) with Server-Side Rendered (SSR) EJS templates (`ejs`)
- **Database:** Built-in `node:sqlite` (`DatabaseSync`) with WAL journaling and foreign-key enforcement
- **Security Stack:** `helmet` (CSP & HTTP security headers), `express-rate-limit` (brute-force & spam throttling), `cookie-parser` (signed `HttpOnly` HMAC session cookies), `node:crypto` `scrypt` password hashing, double-submit HMAC CSRF tokens, `sanitize-html` input sanitization, `multer` (v2.x) strict MIME-validated uploads
- **Email Notifications:** `nodemailer` (configurable via `.env` or Admin Settings; fails safely when SMTP is not yet configured)
- **Internationalization Readiness:** Centralized JSON locale dictionaries (`src/locales/en.json`, `src/locales/si.json`) with `/lang/en` and `/lang/si` switching and `Noto Sans Sinhala` typography support

### Why This Stack Fits Long-Term Business Growth
1. **SEO-First Server Rendering:** Every public route, package detail page, destination page, blog article, `/sitemap.xml`, and `/robots.txt` renders complete semantic HTML with unique titles, meta descriptions, canonical URLs, Open Graph tags, and JSON-LD structured data (`TravelAgency` & `FAQPage`).
2. **Zero Native Build Fragility:** Using Node's native `node:sqlite` and `node:crypto` `scrypt` eliminates C++ compiler dependencies on Windows and Linux hosts while keeping deployment lightweight and reliable.
3. **Zero Hardcoded Credentials:** No default admin passwords are shipped in source code. On first launch, `/admin/setup` allows the owner to create their administrator account with strict password complexity rules, then locks permanently.

---

## 2. Local Running Instructions

1. Install dependencies:
   ```powershell
   npm install
   ```
2. Copy `.env.example` to `.env` and configure `SESSION_SECRET`, `CSRF_SECRET`, `SITE_URL`, and optional SMTP/GA4 keys.
3. Start the server:
   ```powershell
   npm start
   ```
4. Open `http://localhost:3000` for the public website, and `http://localhost:3000/admin` for initial Administrator Account Setup.
5. Offline password reset CLI (if SMTP is not configured):
   ```powershell
   npm run create-admin
   ```

---

## 3. Domain & Hosting Preparation

### Suggested Domain Options (Availability & Pricing Must Be Checked Before Purchase)
- **Recommended:** `milvoratravels.com`
- Alternatives: `milvoratravels.lk`, `milvoratravelsandtours.com`

*Note: No domain or hosting account has been purchased or configured automatically.*

### Hosting Requirements
- Node.js 22.5+ / 26 LTS hosting (e.g., DigitalOcean App Platform / Droplet, Render, Railway, Fly.io, or VPS with Nginx reverse proxy + PM2)
- Persistent disk volume mounted for `data/` (SQLite database) and `public/uploads/` (owner-uploaded media)
- Free or managed SSL/TLS certificate (HTTPS via Let's Encrypt / Cloudflare)
- Automated daily off-site backups of `data/milvora.db` and `public/uploads/`

### Production Environment Checklist
1. Set `NODE_ENV=production` and `SITE_URL=https://milvoratravels.com` (once domain is active).
2. Generate strong 64-character random hex secrets for `SESSION_SECRET` and `CSRF_SECRET`.
3. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `ADMIN_NOTIFICATION_EMAIL` so inquiry alerts and admin password resets deliver via email.
4. Enter your official Google Analytics 4 Measurement ID (`G-XXXXXXXXXX`) in `.env` or Admin Settings (analytics loads only after visitor consent).

---

## 4. Owner Review & Pending Assets Checklist

Before final commercial launch, the company owner should review and upload/confirm the following via the **Admin Dashboard**:

1. **Official Company Logo:** Upload via **Admin > Website Settings** to replace the logo placeholder.
2. **Founder Photograph (`MILINDA GUNASEKARE`):** Upload genuine portrait via **Admin > Website Settings**.
3. **Team Profiles:** Replace the 5 editable position placeholders under **Admin > Staff & Team** with actual staff names, photos, and authorized contact details.
4. **Tour Package Pricing:** Update specific packages under **Admin > Packages & Pricing** from `Price on Request` to confirmed `LKR` or `USD` amounts where fixed pricing applies.
5. **Genuine Photographs & Videos:** Upload real company trip photos/videos under **Admin > Gallery & Videos**.
6. **Customer Testimonials:** Add genuine verified reviews under **Admin > Customer Reviews**.
7. **Policy Documents:** Review and approve all 5 draft policies (Privacy Policy, Terms & Conditions, Booking Terms & Conditions, Cancellation & Refund Policy, Cookie Policy) under **Admin > Website Content & Policies**.
8. **Payment & Bank Details:** Update manual Bank Transfer instructions under **Admin > Website Settings**.
9. **Social Media URLs:** Add official Instagram and TikTok URLs when launched under **Admin > Website Settings**.
10. **Google Analytics 4 & SMTP Credentials:** Add official Measurement ID and SMTP credentials.
