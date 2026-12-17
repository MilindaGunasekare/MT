const path = require('node:path');
const crypto = require('node:crypto');
const fs = require('node:fs');
const multer = require('multer');
const env = require('../config/env');

const IMAGE_MIMES = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/svg+xml', '.svg'],
]);

const VIDEO_MIMES = new Map([
  ['video/mp4', '.mp4'],
  ['video/webm', '.webm'],
]);

function makeUploader(subdir = 'images', allowVideo = false) {
  const destDir = path.join(env.UPLOAD_DIR, subdir);
  fs.mkdirSync(destDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, destDir),
    filename: (_req, file, cb) => {
      const ext =
        IMAGE_MIMES.get(file.mimetype) ||
        (allowVideo ? VIDEO_MIMES.get(file.mimetype) : null) ||
        '';
      const safeName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
      cb(null, safeName);
    },
  });

  return multer({
    storage,
    limits: {
      fileSize: allowVideo ? 50 * 1024 * 1024 : 8 * 1024 * 1024,
    },
    fileFilter: (_req, file, cb) => {
      const validImage = IMAGE_MIMES.has(file.mimetype);
      const validVideo = allowVideo && VIDEO_MIMES.has(file.mimetype);
      if (!validImage && !validVideo) {
        return cb(new Error('Unsupported file format. Allowed: JPG, PNG, WebP' + (allowVideo ? ', MP4, WebM' : '') + '.'));
      }
      cb(null, true);
    },
  });
}

module.exports = {
  uploadImage: makeUploader('images', false),
  uploadBrand: makeUploader('brand', false),
  uploadMedia: makeUploader('images', true),
};
