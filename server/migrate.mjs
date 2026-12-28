// One-account username migration for existing JSON data.
// Set AS_MIGRATION_LEGACY_ID, AS_MIGRATION_LEGACY_SECRET,
// AS_MIGRATION_USERNAME, and AS_MIGRATION_PASSWORD in the shell only.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes, scryptSync, timingSafeEqual, createHash} from 'node:crypto';

const root = path.dirname(fileURLToPath(import.meta.url));
const data = path.resolve(process.env.AS_DATA_DIR || path.join(root, 'private-data'));
const dbPath = path.join(data, 'db.json');

if (!fs.existsSync(dbPath)) throw new Error('Database file not found');

const legacyId = process.env.AS_MIGRATION_LEGACY_ID;
const legacySecret = process.env.AS_MIGRATION_LEGACY_SECRET;
const username = process.env.AS_MIGRATION_USERNAME?.trim();
const password = process.env.AS_MIGRATION_PASSWORD;

if (!legacyId || !legacySecret || !username || !password) {
  throw new Error('Missing migration environment variables');
}
if (!/^[A-Za-z0-9_.-]{4,20}$/.test(username)) throw new Error('Invalid username');
if (password.length < 12) throw new Error('Password must be at least 12 characters');

const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
const target = db.users?.find(user => user.id === legacyId);
if (!target) throw new Error('Legacy account not found');
if (target.username) throw new Error('Account already has a username');
if (db.users.some(user => user.username?.toLowerCase() === username.toLowerCase())) {
  throw new Error('Username already in use');
}

const [salt, expected] = String(target.secret || '').split(':');
let matches = false;
try {
  const actual = scryptSync(legacySecret, salt, 64);
  matches = timingSafeEqual(actual, Buffer.from(expected, 'hex'));
} catch {}
if (!matches) throw new Error('Invalid existing credentials');

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backup = dbPath + `.backup-${stamp}.json`;
fs.copyFileSync(dbPath, backup, fs.constants.COPYFILE_EXCL);
fs.chmodSync(backup, 0o600);
const sourceSha = createHash('sha256').update(fs.readFileSync(dbPath)).digest('hex');
const backupSha = createHash('sha256').update(fs.readFileSync(backup)).digest('hex');
if (sourceSha !== backupSha) {
  fs.unlinkSync(backup);
  throw new Error('Backup verification failed');
}

const newSalt = randomBytes(16).toString('hex');
target.username = username.toLowerCase();
target.secret = newSalt + ':' + scryptSync(password, newSalt, 64).toString('hex');
const tmp = dbPath + '.tmp';
fs.writeFileSync(tmp, JSON.stringify(db, null, 2), {mode: 0o600});
fs.renameSync(tmp, dbPath);
fs.chmodSync(dbPath, 0o600);

console.log(`Migrated account ${target.id}; backup: ${backup}`);
