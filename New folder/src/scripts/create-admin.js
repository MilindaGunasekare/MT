const readline = require('node:readline');
const { getDb } = require('../db/database');
const { seedDatabase } = require('../db/seed');
const { hashPassword, validateStrongPassword, isValidEmail } = require('../middleware/security');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((resolve) => rl.question(q, resolve));

(async () => {
  try {
    getDb();
    seedDatabase();
    const db = getDb();

    console.log('\n=== Milvora Travels & Tours — Administrator Account Setup ===\n');
    const name = (await ask('Administrator Full Name (e.g. Milinda Gunasekare): ')).trim();
    const email = (await ask('Administrator Email: ')).trim().toLowerCase();
    if (!isValidEmail(email)) {
      console.error('Invalid email address.');
      process.exit(1);
    }
    const password = await ask('Password (min 12 chars, upper, lower, number, symbol): ');
    const err = validateStrongPassword(password);
    if (err) {
      console.error(err);
      process.exit(1);
    }

    const existing = db.prepare('SELECT id FROM admins WHERE email = ?').get(email);
    const hash = hashPassword(password);
    if (existing) {
      db.prepare("UPDATE admins SET name = ?, password_hash = ?, failed_attempts = 0, locked_until = NULL, updated_at = datetime('now') WHERE id = ?").run(name, hash, existing.id);
      console.log(`\nUpdated administrator password for ${email}.`);
    } else {
      db.prepare('INSERT INTO admins (name, email, password_hash, role) VALUES (?, ?, ?, ?)').run(name, email, hash, 'owner_admin');
      console.log(`\nCreated administrator account for ${email}.`);
    }
  } finally {
    rl.close();
  }
})();
