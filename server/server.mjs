// AS SWIM ANALYTICS v0.9.11 - local backend
import http from 'node:http';
import {
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
  createHash
} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const data = path.resolve(process.env.AS_DATA_DIR || path.join(root, 'private-data'));
const media = path.join(data, 'videos');
const images = path.join(data, 'images');
fs.mkdirSync(media, {recursive: true, mode: 0o700});
fs.mkdirSync(images, {recursive: true, mode: 0o700});
const dbPath = path.join(data, 'db.json');
const requireTrainerApproval = process.env.AS_REQUIRE_TRAINER_APPROVAL !== 'false';
const betaTrainerInviteCode = typeof process.env.AS_BETA_TRAINER_INVITE_CODE === 'string'
  ? process.env.AS_BETA_TRAINER_INVITE_CODE.trim() : '';

const maxBody = 1024 * 1024;
const maxVideo = 150 * 1024 * 1024;
const types = {'video/mp4': '.mp4', 'video/webm': '.webm', 'video/quicktime': '.mov'};

function readDb() {
  if (!fs.existsSync(dbPath)) {
    return {users: [], videos: [], analyses: [], teams: ['AS1', 'AS2', 'AS3', 'AS4']};
  }
  return JSON.parse(fs.readFileSync(dbPath, 'utf8'));
}

function backupDb() {
  if (!fs.existsSync(dbPath)) return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = dbPath + `.backup-${stamp}.json`;
  fs.copyFileSync(dbPath, backup, fs.constants.COPYFILE_EXCL);
  fs.chmodSync(backup, 0o600);
  if (!fs.readFileSync(backup).equals(fs.readFileSync(dbPath))) {
    try {fs.unlinkSync(backup);} catch {}
    return null;
  }
  return backup;
}

function persist() {
  const tmp = dbPath + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), {mode: 0o600});
  fs.renameSync(tmp, dbPath);
  fs.chmodSync(dbPath, 0o600);
}

function hash(value, salt = randomBytes(16).toString('hex')) {
  return salt + ':' + scryptSync(value, salt, 64).toString('hex');
}

function check(value, stored) {
  try {
    const [salt, expected] = String(stored || '').split(':');
    if (!salt || !expected) return false;
    const actual = scryptSync(value, salt, 64);
    return timingSafeEqual(actual, Buffer.from(expected, 'hex'));
  } catch {
    return false;
  }
}

function uniqueRef() {
  return randomBytes(18).toString('base64url');
}

function normalizeUser(u) {
  u.id = typeof u.id === 'string' && u.id ? u.id : randomUUID();
  u.ref = typeof u.ref === 'string' && u.ref ? u.ref : uniqueRef();
  const legacyChief = u.role === 'chief';
  u.role = legacyChief ? 'trainer' : u.role;
  if (legacyChief) u.approved = true;
  else if (u.role === 'swimmer' && u.approved === undefined) u.approved = true;
  else u.approved = Boolean(u.approved);
  u.username = typeof u.username === 'string' && u.username.trim() ? u.username.trim() : null;
  u.secret = typeof u.secret === 'string' ? u.secret : null;
  u.passwordHash = typeof u.passwordHash === 'string' ? u.passwordHash : u.secret;
  if (!u.secret && u.passwordHash) u.secret = u.passwordHash;
  if (u.role === 'swimmer') u.name = u.name || [u.first, u.initial ? u.initial + '.' : ''].filter(Boolean).join(' ');
  if (u.role === 'chief') u.role = 'trainer';
  if (u.role === 'swimmer') u.approved = true;
  return u;
}

let db = readDb();

// Existing records are never deleted or backed up during startup.
db.users = Array.isArray(db.users) ? db.users : [];
db.videos = Array.isArray(db.videos) ? db.videos : [];
db.analyses = Array.isArray(db.analyses) ? db.analyses : [];
db.teams = Array.isArray(db.teams) ? db.teams : ['AS1', 'AS2', 'AS3', 'AS4'];

const seenRefs = new Set();
const seenUsernames = new Set();
for (const u of db.users) {
  normalizeUser(u);
  if (seenRefs.has(u.ref)) u.ref = uniqueRef();
  seenRefs.add(u.ref);
  if (typeof u.username === 'string') {
    u.username = u.username.toLowerCase();
    if (seenUsernames.has(u.username) || u.username.length < 4 || u.username.length > 20) {
      u.username = null;
    } else {
      seenUsernames.add(u.username);
    }
  }
}
for (const v of db.videos) {
  v.ref = typeof v.ref === 'string' ? v.ref : uniqueRef();
  if (!v.ownerId && v.swimmerId) v.ownerId = v.swimmerId;
  if (typeof v.title !== 'string') v.title = null;
  if (v.title !== null) {
    const title = v.title.trim();
    v.title = title.length >= 3 && title.length <= 100 ? title : null;
  }
  if (typeof v.duration !== 'number' || !Number.isFinite(v.duration) || v.duration < 0) v.duration = null;
  if (typeof v.thumbnailFilename !== 'string') v.thumbnailFilename = null;
}
for (const a of db.analyses) {
  a.ref = typeof a.ref === 'string' ? a.ref : uniqueRef();
  if (!Number.isInteger(a.version) || a.version < 1) a.version = 1;
  if (typeof a.updatedAt !== 'string') a.updatedAt = a.createdAt || new Date().toISOString();
  if (!['Ny', 'Set', 'Arkiveret'].includes(a.status)) a.status = 'Ny';
  if (typeof a.worksWell !== 'string') a.worksWell = '';
  if (typeof a.improve !== 'string') a.improve = '';
  if (typeof a.nextFocus !== 'string') a.nextFocus = '';
  if (a.metrics !== undefined && (!a.metrics || typeof a.metrics !== 'object')) a.metrics = null;
  if (!Array.isArray(a.strokes)) a.strokes = [];
  if (!Array.isArray(a.events)) a.events = [];
  if (!Array.isArray(a.rotationRules)) a.rotationRules = [];
  if (![0, 90, 180, 270].includes(a.manualRotation)) a.manualRotation = 0;
}
persist();

function json(res, status, body, extra = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Pragma': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    ...extra
  });
  res.end(JSON.stringify(body));
}

function fail(res, status, message) {
  const translations = {
    'Login required': 'Du skal logge ind.',
    'Trainer approval pending': 'Trænerprofilen afventer godkendelse.',
    'Access denied': 'Du har ikke adgang til denne handling.',
    'CSRF validation failed': 'Sessionen kunne ikke valideres. Log ind igen.',
    'Invalid credentials': 'Forkert brugernavn eller adgangskode.',
    'Try again later': 'Prøv igen senere.',
    'Server error': 'Der opstod en uventet serverfejl.',
    'Not found': 'Siden eller ressourcen blev ikke fundet.',
    'Unsupported video type': 'Videotypen understøttes ikke.',
    'Invalid video file': 'Filen er ikke en gyldig videofil.',
    'Invalid thumbnail': 'Miniaturebilledet er ugyldigt.',
    'Invalid analysis': 'Analysen indeholder ugyldige oplysninger.',
    'Invalid structured feedback': 'Den strukturerede feedback er ugyldig.',
    'Invalid image': 'Stilbilledet er ugyldigt.',
    'Invalid PNG': 'Stilbilledet skal være en gyldig PNG-fil.',
    'Analysis not found': 'Analysen blev ikke fundet.',
    'Video file not found': 'Videofilen blev ikke fundet.',
    'Video must be 1 to 150 MB': 'Videofilen skal være mellem 1 og 150 MB.',
    'Title must be 3 to 100 characters': 'Videotitlen skal være på 3-100 tegn.',
    'Profile awaits approval': 'Profilen afventer godkendelse.',
    'Invalid first name': 'Fornavnet er ugyldigt.',
    'Invalid surname initial': 'Det første bogstav i efternavnet er ugyldigt.',
    'Username is invalid or already in use': 'Brugernavnet er ugyldigt eller er allerede i brug.',
    'Password must be at least 12 characters': 'Adgangskoden skal være mindst 12 tegn.',
    'Invalid role': 'Vælg en gyldig rolle.',
    'Invalid team': 'Holdet er ugyldigt.',
    'Invalid migration fields': 'Oplysningerne til profiloverførslen er ugyldige.',
    'Username is already in use': 'Brugernavnet er allerede i brug.',
    'Existing credentials did not identify exactly one account': 'De eksisterende oplysninger kunne ikke identificere én profil.',
    'Migration backup could not be created': 'Sikkerhedskopien kunne ikke oprettes.',
    'Approval not permitted': 'Denne profil kan ikke godkendes.',
    'A trainer cannot approve themselves': 'En træner kan ikke godkende sin egen profil.',
    'Bootstrap is not configured': 'Den sikre startgodkendelse er ikke konfigureret.',
    'Invalid bootstrap token': 'Startgodkendelsens nøgle er ugyldig.',
    'A trainer is already approved': 'Der er allerede godkendt en træner.',
    'Pending trainer not found': 'Den ventende trænerprofil blev ikke fundet.',
    'Incomplete upload': 'Upload blev afbrudt eller er ufuldstændig.',
    'Only the owner or an approved trainer may edit the title': 'Kun ejeren eller en godkendt træner må ændre titlen.',
    'Approved trainers may only analyze swimmer videos': 'Træneren kan kun analysere videoer til en svømmerprofil.',
    'Invalid swimmer': 'Svømmerprofilen er ugyldig.',
    'Invalid measurements': 'Svømmedataene er ugyldige.',
    'Invalid stroke data': 'Tagregistreringerne er ugyldige.',
    'Invalid race events': 'Løbsmarkeringerne er ugyldige.',
    'Analyses must belong to the same swimmer': 'Analyserne skal tilhøre samme svømmer.',
    'Deletion not permitted': 'Profilen kan ikke slettes.',
    'The same analysis cannot be compared with itself': 'Den samme analyse kan ikke vælges som både FØR og EFTER.'
  };
  json(res, status, {error: translations[message] || message});
}

function body(req, limit = maxBody) {
  return new Promise((resolve, reject) => {
    let chunks = [];
    let n = 0;
    let settled = false;
    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      const error = new Error('Forespørgslen overskred tidsgrænsen');
      error.status = 408;
      req.destroy();
      reject(error);
    }, 120000);
    req.on('data', chunk => {
      if (settled) return;
      n += chunk.length;
      if (n > limit) {
        settled = true;
        clearTimeout(timeout);
        reject(Object.assign(new Error('Filen eller forespørgslen er for stor'), {status: 413}));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve(Buffer.concat(chunks));
    });
    req.on('aborted', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      const error = new Error('Upload blev afbrudt');
      error.status = 400;
      reject(error);
    });
    req.on('error', error => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (!error.status) error.status = 400;
      reject(error);
    });
  });
}

function publicUser(u) {
  return {
    ref: u.ref,
    username: u.username,
    name: u.name,
    team: u.team,
    role: u.role,
    approved: u.approved
  };
}

function publicVideo(v) {
  const owner = db.users.find(u => u.id === (v.ownerId || v.swimmerId));
  const swimmer = db.users.find(u => u.id === v.swimmerId);
  return {
    ref: v.ref,
    swimmerRef: swimmer?.ref || null,
    swimmerName: swimmer?.name || null,
    team: swimmer?.team || owner?.team || null,
    ownerRef: owner?.ref || null,
    title: v.title,
    duration: v.duration,
    hasThumbnail: Boolean(v.thumbnailFilename),
    bytes: v.bytes,
    createdAt: v.createdAt
  };
}

function publicAnalysis(a) {
  const video = db.videos.find(v => v.id === a.videoId);
  const swimmer = db.users.find(u => u.id === a.swimmerId);
  const trainer = db.users.find(u => u.id === a.trainerId);
  const metrics = a.metrics && typeof a.metrics === 'object' ? {
    cycles: Number.isFinite(a.metrics.cycles) ? a.metrics.cycles : null,
    seconds: Number.isFinite(a.metrics.seconds) ? a.metrics.seconds : null,
    distance: Number.isFinite(a.metrics.distance) ? a.metrics.distance : null,
    rate: Number.isFinite(a.metrics.rate) ? a.metrics.rate : null,
    length: Number.isFinite(a.metrics.length) ? a.metrics.length : null,
    speed: Number.isFinite(a.metrics.speed) ? a.metrics.speed : null
  } : null;
  const strokes = Array.isArray(a.strokes) ? a.strokes.filter(Number.isFinite) : [];
  const events = Array.isArray(a.events) ? a.events.filter(e =>
    e && typeof e.type === 'string' && Number.isFinite(e.t)
  ) : [];
  const start = events.find(e => e.type === 'start');
  const breakout = events.find(e => e.type === 'breakout');
  const finish = events.find(e => e.type === 'finish');
  return {
    ref: a.ref,
    version: Number.isInteger(a.version) ? a.version : 1,
    updatedAt: typeof a.updatedAt === 'string' ? a.updatedAt : a.createdAt,
    videoRef: video?.ref,
    videoTitle: video?.title || null,
    swimmerRef: swimmer?.ref,
    swimmerName: swimmer?.name || null,
    trainerName: trainer?.name || null,
    comment: a.comment,
    overallComment: typeof a.overallComment === 'string' ? a.overallComment : '',
    worksWell: a.worksWell || '',
    improve: a.improve || '',
    nextFocus: a.nextFocus || '',
    rotationRules: a.rotationRules,
    manualRotation: [0, 90, 180, 270].includes(a.manualRotation) ? a.manualRotation : 0,
    frames: Array.isArray(a.frames) ? a.frames.map(frame => ({
      ref: frame.ref,
      time: frame.time,
      comment: frame.comment,
      worksWell: frame.worksWell || '',
      improve: frame.improve || '',
      nextFocus: frame.nextFocus || '',
      marks: frame.marks,
      measurements: frame.measurements,
      hasImage: Boolean(frame.imageFilename)
    })) : (a.imageFilename ? [{
      ref: a.ref + '-legacy-frame',
      time: null,
      comment: a.comment || '',
      marks: [],
      measurements: metrics,
      hasImage: true
    }] : []),
    comparisons: Array.isArray(a.comparisons) ? a.comparisons.map(comparison => ({
      ref: comparison.ref,
      previousAnalysisRef: comparison.previousAnalysisRef,
      afterAnalysisRef: comparison.afterAnalysisRef,
      comment: comparison.comment,
      beforeFrameRef: comparison.beforeFrameRef,
      afterFrameRef: comparison.afterFrameRef,
      hasBeforeImage: Boolean(comparison.beforeImageFilename),
      hasAfterImage: Boolean(comparison.afterImageFilename)
    })) : [],
    status: ['Ny', 'Set', 'Arkiveret'].includes(a.status) ? a.status : 'Ny',
    createdAt: a.createdAt,
    hasImage: Boolean(a.imageFilename),
    measurements: metrics,
    strokeCount: strokes.length,
    breakoutTime: start && breakout ? breakout.t - start.t : null,
    raceTime: start && finish ? finish.t - start.t : null
  };
}

function suggestedVideoTitle(date = new Date()) {
  const formatted = date.toLocaleString('da-DK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).replace(',', ' kl.');
  return `Video – ${formatted}`;
}

const sessions = new Map();
const attempts = new Map();

function sessionData(req) {
  const match = /\bas_session=([a-f0-9]{64})/.exec(req.headers.cookie || '');
  if (!match) return null;
  const key = createHash('sha256').update(match[1]).digest('hex');
  const session = sessions.get(key);
  if (!session || session.expiresAt < Date.now()) {
    if (session) sessions.delete(key);
    return null;
  }
  session.expiresAt = Date.now() + 8 * 3600e3;
  return session;
}

function user(req) {
  const session = sessionData(req);
  if (!session) return null;
  return db.users.find(u => u.id === session.id) || null;
}

function setSession(res, u) {
  for (const [key, session] of sessions) {
    if (session.id === u.id) sessions.delete(key);
  }
  const token = randomBytes(32).toString('hex');
  const csrf = randomBytes(32).toString('base64url');
  sessions.set(createHash('sha256').update(token).digest('hex'), {
    id: u.id,
    csrf,
    expiresAt: Date.now() + 8 * 3600e3
  });
  return {
    'Set-Cookie': [
      `as_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${process.env.AS_SECURE_COOKIE === '1' ? '; Secure' : ''}`,
      `as_csrf=${csrf}; SameSite=Strict; Path=/; Max-Age=28800${process.env.AS_SECURE_COOKIE === '1' ? '; Secure' : ''}`
    ]
  };
}

function requireSessionCsrf(req, res) {
  const session = sessionData(req);
  if (!session) return true;
  const match = /(?:^|;\s*)as_csrf=([^;]+)/.exec(req.headers.cookie || '');
  const cookieToken = match ? decodeURIComponent(match[1]) : '';
  const headerToken = String(req.headers['x-csrf-token'] || '');
  if (!cookieToken || !headerToken || cookieToken !== session.csrf) {
    fail(res, 403, 'CSRF validation failed');
    return false;
  }
  return true;
}

function auth(req, res, roles) {
  const u = user(req);
  if (!u) {
    fail(res, 401, 'Login required');
    return null;
  }
  if (u.role === 'trainer' && !u.approved) {
    if (!roles) return u;
    fail(res, 403, 'Trainer approval pending');
    return null;
  }
  if (roles && !roles.includes(u.role)) {
    fail(res, 403, 'Access denied');
    return null;
  }
  if (u.role === 'swimmer' && !u.approved) {
    fail(res, 403, 'Profile awaits approval');
    return null;
  }
  return u;
}

function canSee(u, swimmerId) {
  if (u.role === 'swimmer') return u.approved && u.id === swimmerId;
  if (u.role === 'trainer') return u.approved;
  return false;
}

function canViewVideo(u, video) {
  if (u.role === 'swimmer') return u.approved && video.swimmerId === u.id;
  if (u.role === 'trainer' && u.approved) return true;
  if (u.role === 'trainer' && !u.approved) return video.ownerId === u.id || video.swimmerId === u.id;
  return false;
}

function canViewAnalysis(u, analysis) {
  if (u.role === 'swimmer') return u.approved && analysis.swimmerId === u.id;
  if (u.role === 'trainer' && u.approved) return true;
  if (u.role === 'trainer' && !u.approved) {
    const video = db.videos.find(v => v.id === analysis.videoId);
    return analysis.trainerId === u.id || (video && (video.ownerId === u.id || video.swimmerId === u.id));
  }
  if (!u.approved) return false;
  return u.id === swimmerId;
}

function usernameAvailable(username, excludeId) {
  return !db.users.some(u => u.id !== excludeId && typeof u.username === 'string' &&
    u.username.toLowerCase() === username.toLowerCase());
}

function validUsername(value) {
  return /^[A-Za-z0-9_.-]{4,20}$/.test(value);
}

function recordAttempt(ip, username) {
  const key = ip + ':' + username.toLowerCase();
  const now = Date.now();
  const record = attempts.get(key) || {n: 0, until: 0};
  if (record.until > now) return record;
  if (record.until && record.until <= now) {
    record.n = 0;
    record.until = 0;
  }
  attempts.set(key, record);
  return record;
}

export function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const route = url.pathname;

      if (req.method === 'GET' && route === '/') {
        res.writeHead(302, {Location: '/portal'});
        return res.end();
      }
      if (req.method === 'GET' && route === '/app') {
        if (!user(req)) {
          res.writeHead(302, {Location: '/portal'});
          return res.end();
        }
        const html = fs.readFileSync(path.join(root, '..', 'index.html'));
        res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'});
        return res.end(html);
      }
      if (req.method === 'GET' && route === '/client.mjs') {
        const js = fs.readFileSync(path.join(root, 'client.mjs'));
        res.writeHead(200, {'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store'});
        return res.end(js);
      }
      if (req.method === 'GET' && route === '/finalize.mjs') {
        if (!user(req)) return fail(res, 403, 'Access denied');
        const js = fs.readFileSync(path.join(root, 'finalize.mjs'));
        res.writeHead(200, {'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'});
        return res.end(js);
      }
      if (req.method === 'GET' && route === '/aalborg-svoemmeklub-logo.jpg') {
        const image = fs.readFileSync(path.join(root, '..', 'aalborg-svoemmeklub-logo.jpg'));
        res.writeHead(200, {'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600'});
        return res.end(image);
      }
      if (req.method === 'GET' && route === '/portal') {
        const html = fs.readFileSync(path.join(root, 'portal.html'));
        res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'});
        return res.end(html);
      }
      if (req.method === 'GET' && route === '/api/health') {
        return json(res, 200, {ok: true, mode: 'local-prototype'});
      }

      if (req.method === 'POST' && route === '/api/register') {
        const x = JSON.parse((await body(req)).toString());
        const first = String(x.first || '').trim();
        const initial = String(x.initial || '').trim().toUpperCase();
        const username = String(x.username || '').trim();
        const password = String(x.password || '');
        const role = String(x.role || '');
        const team = String(x.team || '');
        const inviteCode = typeof x.trainerInviteCode === 'string' ? x.trainerInviteCode.trim() : '';
        if (!/^[\p{L}][\p{L} '\-]{0,39}$/u.test(first)) return fail(res, 400, 'Invalid first name');
        if (!/^[\p{L}]$/u.test(initial)) return fail(res, 400, 'Invalid surname initial');
        if (!validUsername(username) || !usernameAvailable(username)) return fail(res, 409, 'Username is invalid or already in use');
        if (password.length < 12) return fail(res, 400, 'Password must be at least 12 characters');
        if (!['swimmer', 'trainer'].includes(role)) return fail(res, 400, 'Invalid role');
        if (!db.teams.includes(team)) return fail(res, 400, 'Invalid team');

        const validBetaInvite = role === 'trainer' &&
          !requireTrainerApproval &&
          betaTrainerInviteCode.length > 0 &&
          inviteCode.length === betaTrainerInviteCode.length &&
          timingSafeEqual(Buffer.from(inviteCode), Buffer.from(betaTrainerInviteCode));
        const approved = role === 'swimmer' || validBetaInvite;

        const u = {
          id: randomUUID(),
          ref: uniqueRef(),
          name: `${first} ${initial}.`,
          first,
          initial,
          team,
          role,
          approved,
          username: username.toLowerCase(),
          secret: hash(password)
        };
        db.users.push(u);
        persist();
        return json(res, 201, {
          profile: publicUser(u),
          status: role === 'trainer'
            ? (approved ? 'active' : 'awaiting trainer approval')
            : 'active'
        });
      }

      // Legacy account migration claim. The existing secret is proof of account possession;
      // ordinary users never enter or receive an internal UUID.
      if (req.method === 'POST' && route === '/api/migrate/claim-username') {
        const x = JSON.parse((await body(req)).toString());
        const username = String(x.username || '').trim();
        const password = String(x.password || '');
        const legacySecret = String(x.legacySecret || '');
        if (!validUsername(username) || password.length < 12) return fail(res, 400, 'Invalid migration fields');
        if (!usernameAvailable(username)) return fail(res, 409, 'Username is already in use');
        const eligible = db.users.filter(u => !u.username && check(legacySecret, u.secret));
        if (eligible.length !== 1) return fail(res, 401, 'Existing credentials did not identify exactly one account');
        const u = eligible[0];
        const migrationBackup = backupDb();
        if (!migrationBackup) return fail(res, 500, 'Migration backup could not be created');
        u.username = username.toLowerCase();
        u.secret = hash(password);
        persist();
        return json(res, 200, {profile: publicUser(u), migrated: true});
      }

      if (req.method === 'POST' && route === '/api/login') {
        const ip = req.socket.remoteAddress || 'local';
        const x = JSON.parse((await body(req)).toString());
        const username = String(x.username || '').trim();
        const password = String(x.password || '');
        const record = recordAttempt(ip, username);
        if (record.until > Date.now()) return fail(res, 429, 'Try again later');
        const u = db.users.find(user => typeof user.username === 'string' &&
          user.username.toLowerCase() === username.toLowerCase());
        if (!u || !check(password, u.secret)) {
          record.n++;
          if (record.n >= 5) {
            record.n = 0;
            record.until = Date.now() + 15 * 60e3;
          }
          attempts.set(ip + ':' + username.toLowerCase(), record);
          return fail(res, 401, 'Invalid credentials');
        }
        attempts.delete(ip + ':' + username.toLowerCase());
        return json(res, 200, {user: publicUser(u)}, setSession(res, u));
      }

      if (req.method === 'POST' && route === '/api/logout') {
        if (!requireSessionCsrf(req, res)) return;
        const session = sessionData(req);
        if (session) {
          for (const [key, value] of sessions) if (value.id === session.id) sessions.delete(key);
        }
        return json(res, 200, {ok: true}, {'Set-Cookie': [
          'as_session=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/',
          'as_csrf=; Max-Age=0; SameSite=Strict; Path=/'
        ]});
      }

      if (req.method === 'GET' && route === '/api/me') {
        const u = auth(req, res);
        if (!u) return;
        return json(res, 200, {user: publicUser(u)});
      }

      if (req.method === 'GET' && route === '/api/pending') {
        const u = auth(req, res, ['trainer']);
        if (!u) return;
        if (!u.approved) return fail(res, 403, 'Trainer approval pending');
        return json(res, 200, {
          users: db.users.filter(x => !x.approved && (x.role === 'swimmer' || x.role === 'trainer'))
            .map(publicUser)
        });
      }

      if (req.method === 'POST' && route.startsWith('/api/approve/')) {
        if (!requireSessionCsrf(req, res)) return;
        const u = auth(req, res, ['trainer']);
        if (!u) return;
        if (!u.approved) return fail(res, 403, 'Trainer approval pending');
        const ref = route.split('/')[3];
        const target = db.users.find(x => x.ref === ref);
        if (!target || target.approved) return fail(res, 403, 'Approval not permitted');
        if (target.id === u.id) return fail(res, 403, 'A trainer cannot approve themselves');
        target.approved = true;
        persist();
        return json(res, 200, {user: publicUser(target)});
      }

      // Secure one-time bootstrap for the first trainer. No public UI/admin role is involved.
      if (req.method === 'POST' && route.startsWith('/api/bootstrap/approve-first-trainer/')) {
        const token = req.headers['x-bootstrap-token'];
        const configured = process.env.AS_BOOTSTRAP_TOKEN;
        if (!configured || typeof token !== 'string') return fail(res, 403, 'Bootstrap is not configured');
        let valid = false;
        try {
          valid = timingSafeEqual(Buffer.from(token), Buffer.from(configured));
        } catch {}
        if (!valid) return fail(res, 403, 'Invalid bootstrap token');
        if (db.users.some(u => u.role === 'trainer' && u.approved)) return fail(res, 409, 'A trainer is already approved');
        const ref = route.split('/')[4];
        const target = db.users.find(u => u.ref === ref && u.role === 'trainer' && !u.approved);
        if (!target) return fail(res, 404, 'Pending trainer not found');
        target.approved = true;
        persist();
        return json(res, 200, {user: publicUser(target), approvedBy: 'bootstrap'});
      }

      if (req.method === 'GET' && route === '/api/teams') {
        const u = auth(req, res);
        if (!u) return;
        return json(res, 200, {teams: db.teams});
      }

      if (req.method === 'GET' && route === '/api/swimmers') {
        const u = auth(req, res, ['trainer']);
        if (!u) return;
        if (!u.approved) return fail(res, 403, 'Trainer approval pending');
        return json(res, 200, {
          swimmers: db.users.filter(x => x.role === 'swimmer' && x.approved &&
            (!url.searchParams.get('team') || x.team === url.searchParams.get('team'))).map(publicUser)
        });
      }

      if (req.method === 'POST' && route === '/api/videos') {
        if (!requireSessionCsrf(req, res)) return;
        const u = auth(req, res);
        if (!u) return;
        const swimmerRef = url.searchParams.get('swimmerRef');
        const rawTitle = url.searchParams.get('title');
        let title = rawTitle === null ? null : String(rawTitle).trim();
        if (title !== null && (title.length < 3 || title.length > 100)) {
          return fail(res, 400, 'Title must be 3 to 100 characters');
        }
        if (!title) title = suggestedVideoTitle();
        const durationHeader = Number(url.searchParams.get('duration'));
        const duration = Number.isFinite(durationHeader) && durationHeader >= 0
          ? Math.round(durationHeader * 10) / 10
          : null;
        let target = null;
        if (u.role === 'swimmer') {
          target = db.users.find(x => x.ref === swimmerRef && x.id === u.id);
        } else if (u.role === 'trainer' && u.approved) {
          if (swimmerRef) {
            target = db.users.find(x => x.ref === swimmerRef && x.role === 'swimmer' && x.approved);
          }
        } else if (u.role === 'trainer' && !u.approved) {
          if (swimmerRef && swimmerRef !== u.ref) return fail(res, 403, 'Pending trainers may only upload for themselves');
        }
        if (u.role === 'swimmer' && !target) return fail(res, 403, 'Access denied');
        if (u.role === 'trainer' && u.approved && swimmerRef && !target) return fail(res, 403, 'Access denied');
        const mime = String(req.headers['content-type'] || '').split(';')[0];
        if (!types[mime]) return fail(res, 415, 'Unsupported video type');
        const declared = Number(req.headers['content-length']);
        if (!Number.isFinite(declared) || declared < 1 || declared > maxVideo) return fail(res, 413, 'Video must be 1 to 150 MB');
        const buffer = await body(req, maxVideo);
        if (buffer.length !== declared) return fail(res, 400, 'Incomplete upload');
        const mp4 = buffer.subarray(4, 8).toString('ascii') === 'ftyp';
        const webm = buffer.subarray(0, 4).toString('hex') === '1a45dfa3';
        const quicktime = mp4;
        if ((mime === 'video/mp4' || mime === 'video/quicktime') && !mp4 && !quicktime) {
          return fail(res, 400, 'Invalid video file');
        }
        if (mime === 'video/webm' && !webm) return fail(res, 400, 'Invalid video file');
        const id = randomUUID();
        const filename = id + types[mime];
        fs.writeFileSync(path.join(media, filename), buffer, {flag: 'wx', mode: 0o600});
        const entry = {
          id,
          ref: uniqueRef(),
          ownerId: u.id,
          swimmerId: target ? target.id : null,
          filename,
          mime,
          bytes: buffer.length,
          title,
          duration,
          thumbnailFilename: null,
          createdAt: new Date().toISOString()
        };
        db.videos.push(entry);
        persist();
        return json(res, 201, {video: publicVideo(entry)});
      }

      if (req.method === 'POST' && route.startsWith('/api/videos/') && route.endsWith('/thumbnail')) {
        if (!requireSessionCsrf(req, res)) return;
        const u = auth(req, res);
        if (!u) return;
        const entry = db.videos.find(v => v.ref === route.split('/')[3]);
        if (!entry || !canViewVideo(u, entry)) return fail(res, 403, 'Access denied');
        const x = JSON.parse((await body(req, 2 * 1024 * 1024)).toString());
        if (typeof x.image !== 'string' || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(x.image)) {
          return fail(res, 400, 'Invalid thumbnail');
        }
        const bytes = Buffer.from(x.image.split(',')[1], 'base64');
        if (bytes.length > 1024 * 1024 || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
          return fail(res, 400, 'Invalid thumbnail');
        }
        const thumbnailFilename = entry.id + '-thumbnail.png';
        fs.writeFileSync(path.join(images, thumbnailFilename), bytes, {flag: 'w', mode: 0o600});
        entry.thumbnailFilename = thumbnailFilename;
        persist();
        return json(res, 200, {thumbnail: true});
      }

      if (req.method === 'PATCH' && route.startsWith('/api/videos/') ) {
        if (!requireSessionCsrf(req, res)) return;
        const u = auth(req, res);
        if (!u) return;
        const entry = db.videos.find(v => v.ref === route.split('/')[3]);
        if (!entry || !canViewVideo(u, entry)) return fail(res, 403, 'Access denied');
        const isOwner = entry.ownerId === u.id;
        const canEdit = isOwner || (u.role === 'trainer' && u.approved);
        if (!canEdit) return fail(res, 403, 'Only the owner or an approved trainer may edit the title');
        const x = JSON.parse((await body(req)).toString());
        const title = String(x.title || '').trim();
        if (title.length < 3 || title.length > 100) return fail(res, 400, 'Title must be 3 to 100 characters');
        entry.title = title;
        persist();
        return json(res, 200, {video: publicVideo(entry)});
      }

      if (req.method === 'GET' && route === '/api/videos') {
        const u = auth(req, res);
        if (!u) return;
        return json(res, 200, {videos: db.videos.filter(v => canViewVideo(u, v)).map(publicVideo)});
      }

      if (req.method === 'GET' && route.startsWith('/api/videos/') && route.endsWith('/file')) {
        const u = auth(req, res);
        if (!u) return;
        const entry = db.videos.find(v => v.ref === route.split('/')[3]);
        if (!entry || !canViewVideo(u, entry)) return fail(res, 403, 'Access denied');
        const filePath = path.join(media, entry.filename);
        if (!fs.existsSync(filePath)) return fail(res, 404, 'Video file not found');
        const size = fs.statSync(filePath).size;
        const range = req.headers.range;
        if (range) {
          const match = /^bytes=(\d*)-(\d*)$/.exec(range);
          if (!match) {
            res.writeHead(416, {'Content-Range': `bytes */${size}`});
            return res.end();
          }
          const start = match[1] ? Number(match[1]) : 0;
          const end = match[2] ? Number(match[2]) : size - 1;
          if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || end >= size) {
            res.writeHead(416, {'Content-Range': `bytes */${size}`});
            return res.end();
          }
          res.writeHead(206, {
            'Content-Type': entry.mime,
            'Content-Length': end - start + 1,
            'Accept-Ranges': 'bytes',
            'Content-Range': `bytes ${start}-${end}/${size}`,
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff'
          });
          return fs.createReadStream(filePath, {start, end}).pipe(res);
        }
        res.writeHead(200, {
          'Content-Type': entry.mime,
          'Content-Length': size,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff'
        });
        return fs.createReadStream(filePath).pipe(res);
      }

      if (req.method === 'GET' && route.startsWith('/api/videos/') && route.endsWith('/thumbnail')) {
        const u = auth(req, res);
        if (!u) return;
        const entry = db.videos.find(v => v.ref === route.split('/')[3]);
        if (!entry || !canViewVideo(u, entry)) return fail(res, 403, 'Access denied');
        if (!entry.thumbnailFilename || !fs.existsSync(path.join(images, entry.thumbnailFilename))) {
          res.writeHead(200, {
            'Content-Type': 'image/svg+xml; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff'
          });
          return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360"><rect width="640" height="360" fill="#091d2d"/><circle cx="320" cy="180" r="72" fill="#194057"/><path d="M302 145l82 35-82 35z" fill="#d9edf4"/></svg>');
        }
        res.writeHead(200, {'Content-Type': 'image/png', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'});
        return fs.createReadStream(path.join(images, entry.thumbnailFilename)).pipe(res);
      }

      if (req.method === 'POST' && route === '/api/analyses') {
        if (!requireSessionCsrf(req, res)) return;
        const u = auth(req, res, ['trainer']);
        if (!u) return;
        if (!u.approved) return fail(res, 403, 'Trainer approval pending');
        const x = JSON.parse((await body(req, 8 * 1024 * 1024)).toString());
        const video = db.videos.find(v => v.ref === x.videoRef);
        if (!video || typeof x.comment !== 'string' || x.comment.length > 2000) return fail(res, 400, 'Invalid analysis');
        for (const key of ['worksWell', 'improve', 'nextFocus']) {
          if (x[key] !== undefined && (typeof x[key] !== 'string' || x[key].length > 2000)) {
            return fail(res, 400, 'Invalid structured feedback');
          }
        }
        if (x.measurements !== undefined && x.measurements !== null && typeof x.measurements !== 'object') {
          return fail(res, 400, 'Invalid measurements');
        }
        if (x.overallComment !== undefined && (typeof x.overallComment !== 'string' || x.overallComment.length > 4000)) {
          return fail(res, 400, 'Invalid overall trainer comment');
        }
        if (x.frames !== undefined && (!Array.isArray(x.frames) || x.frames.length > 100)) {
          return fail(res, 400, 'Invalid frames');
        }
        if (x.comparisons !== undefined && (!Array.isArray(x.comparisons) || x.comparisons.length > 100)) {
          return fail(res, 400, 'Invalid comparisons');
        }
        if (x.strokes !== undefined && (!Array.isArray(x.strokes) || x.strokes.length > 10000)) {
          return fail(res, 400, 'Invalid stroke data');
        }
        if (x.events !== undefined && (!Array.isArray(x.events) || x.events.length > 100)) {
          return fail(res, 400, 'Invalid race events');
        }
        if (x.manualRotation !== undefined && ![0, 90, 180, 270].includes(x.manualRotation)) {
          return fail(res, 400, 'Invalid manual rotation');
        }
        if (x.rotationRules !== undefined) {
          if (!Array.isArray(x.rotationRules) || x.rotationRules.length > 50 ||
            x.rotationRules.some(r => !r || !Number.isFinite(r.start) || !Number.isFinite(r.end) ||
              r.end <= r.start || ![0, 90, 180, 270].includes(r.angle))) {
            return fail(res, 400, 'Invalid rotation rules');
          }
        }
        if (!canViewVideo(u, video) || !video.swimmerId) return fail(res, 403, 'Approved trainers may only analyze swimmer videos');
        const swimmer = db.users.find(s => s.id === video.swimmerId);
        if (!swimmer) return fail(res, 400, 'Invalid swimmer');
        const idempotencyKey = req.headers['idempotency-key'];
        if (typeof idempotencyKey === 'string' && idempotencyKey.length <= 128) {
          const existing = db.analyses.find(a => a.idempotencyKey === idempotencyKey && a.swimmerId === swimmer.id);
          if (existing) return json(res, 201, {analysis: publicAnalysis(existing)});
        }
        if (Array.isArray(x.comparisons)) {
          for (const comparison of x.comparisons) {
            if (!comparison || typeof comparison.comment !== 'string' || comparison.comment.length > 2000 ||
              typeof comparison !== 'object') {
              return fail(res, 400, 'Invalid comparisons');
            }
            if (comparison.kind === 'previous') {
              const previous = db.analyses.find(a => a.ref === comparison.previousAnalysisRef);
              if (!previous || previous.swimmerId !== swimmer.id ||
                typeof comparison.afterFrameRef !== 'string') {
                return fail(res, 400, 'Comparisons must use a frame from another analysis for the same swimmer');
              }
              const frameOwner = db.analyses.find(a => comparison.afterFrameRef.startsWith(a.ref + '-frame-'));
              if (!frameOwner || frameOwner.ref !== previous.ref) {
                return fail(res, 400, 'The selected comparison frame does not belong to the previous analysis');
              }
            } else if (comparison.kind === 'frames') {
              if (typeof comparison.beforeImage !== 'string' || typeof comparison.afterImage !== 'string') {
                return fail(res, 400, 'Invalid comparisons');
              }
            } else {
              const previous = db.analyses.find(a => a.ref === comparison.previousAnalysisRef);
              const after = db.analyses.find(a => a.ref === comparison.afterAnalysisRef);
              if (!previous || !after || previous.swimmerId !== swimmer.id || after.swimmerId !== swimmer.id ||
                previous.ref === after.ref) {
                return fail(res, 400, 'Comparisons must use another analysis for the same swimmer');
              }
            }
          }
        }
        const a = {
          id: randomUUID(),
          ref: uniqueRef(),
          version: 1,
          updatedAt: new Date().toISOString(),
          videoId: video.id,
          swimmerId: swimmer.id,
          trainerId: u.id,
          idempotencyKey: typeof idempotencyKey === 'string' ? idempotencyKey.slice(0, 128) : null,
          comment: x.comment,
          overallComment: typeof x.overallComment === 'string' ? x.overallComment.trim() : '',
          worksWell: typeof x.worksWell === 'string' ? x.worksWell.trim() : '',
          improve: typeof x.improve === 'string' ? x.improve.trim() : '',
          nextFocus: typeof x.nextFocus === 'string' ? x.nextFocus.trim() : '',
          rotationRules: Array.isArray(x.rotationRules) ? x.rotationRules.slice(0, 50) : [],
          manualRotation: [0, 90, 180, 270].includes(x.manualRotation) ? x.manualRotation : 0,
          metrics: x.measurements && typeof x.measurements === 'object' ? x.measurements : null,
          strokes: Array.isArray(x.strokes) ? x.strokes.filter(Number.isFinite).slice(0, 10000) : [],
          events: Array.isArray(x.events) ? x.events.filter(e =>
            e && typeof e.type === 'string' && Number.isFinite(e.t)
          ).slice(0, 100) : [],
          status: 'Ny',
          createdAt: new Date().toISOString()
        };
        if (x.image) {
          if (typeof x.image !== 'string' || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(x.image)) return fail(res, 400, 'Invalid image');
          const bytes = Buffer.from(x.image.split(',')[1], 'base64');
          if (bytes.length > 5 * 1024 * 1024 || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return fail(res, 400, 'Invalid PNG');
          a.imageFilename = a.id + '.png';
          fs.writeFileSync(path.join(images, a.imageFilename), bytes, {flag: 'wx', mode: 0o600});
        }
        if (Array.isArray(x.frames) && x.frames.length > 0) {
          a.frames = [];
          for (let index = 0; index < x.frames.length; index++) {
            const frame = x.frames[index];
            if (!frame || typeof frame.image !== 'string' ||
              !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(frame.image) ||
              typeof frame.comment !== 'string' || frame.comment.length > 2000) {
              return fail(res, 400, 'Invalid image');
            }
            const bytes = Buffer.from(frame.image.split(',')[1], 'base64');
            if (bytes.length > 5 * 1024 * 1024 || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
              return fail(res, 400, 'Invalid PNG');
            }
            const filename = `${a.id}-frame-edit-${Date.now()}-${index + 1}.png`;
            fs.writeFileSync(path.join(images, filename), bytes, {flag: 'wx', mode: 0o600});
            a.frames.push({
              ref: `${a.ref}-frame-${index + 1}`,
              time: Number.isFinite(frame.time) ? frame.time : null,
              comment: frame.comment,
              worksWell: typeof frame.worksWell === 'string' ? frame.worksWell : '',
              improve: typeof frame.improve === 'string' ? frame.improve : '',
              nextFocus: typeof frame.nextFocus === 'string' ? frame.nextFocus : '',
              marks: Array.isArray(frame.marks) ? frame.marks.slice(0, 1000) : [],
              measurements: frame.measurements && typeof frame.measurements === 'object' ? frame.measurements : null,
              imageFilename: filename
            });
          }
        }
        if (Array.isArray(x.comparisons)) {
          const comparisonKeys = new Set();
          a.comparisons = [];
          for (let index = 0; index < x.comparisons.length; index++) {
            const comparison = x.comparisons[index];
            const comparisonKey = JSON.stringify([
              comparison.kind,
              comparison.previousAnalysisRef,
              comparison.afterAnalysisRef,
              comparison.beforeFrameRef,
              comparison.afterFrameRef,
              comparison.comment,
              comparison.beforeImage ? createHash('sha256').update(comparison.beforeImage).digest('hex') : null,
              comparison.afterImage ? createHash('sha256').update(comparison.afterImage).digest('hex') : null
            ]);
            if (comparisonKeys.has(comparisonKey)) continue;
            comparisonKeys.add(comparisonKey);
            const saved = {
              ref: `${a.ref}-comparison-${index + 1}`,
              kind: comparison.kind === 'frames' || comparison.kind === 'previous'
                ? comparison.kind : 'legacy',
              previousAnalysisRef: typeof comparison.previousAnalysisRef === 'string'
                ? comparison.previousAnalysisRef : null,
              afterAnalysisRef: typeof comparison.afterAnalysisRef === 'string'
                ? comparison.afterAnalysisRef : null,
              comment: comparison.comment,
              beforeFrameRef: typeof comparison.beforeFrameRef === 'string' ? comparison.beforeFrameRef : null,
              afterFrameRef: typeof comparison.afterFrameRef === 'string' ? comparison.afterFrameRef : null
            };
            for (const side of ['before', 'after']) {
              const image = comparison[`${side}Image`];
              if (typeof image === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(image)) {
                const bytes = Buffer.from(image.split(',')[1], 'base64');
                if (bytes.length > 5 * 1024 * 1024 || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
                  return fail(res, 400, 'Invalid PNG');
                }
                const filename = `${a.id}-comparison-${index + 1}-${side}.png`;
                fs.writeFileSync(path.join(images, filename), bytes, {flag: 'wx', mode: 0o600});
                saved[`${side}ImageFilename`] = filename;
              }
            }
            a.comparisons.push(saved);
          }
        }
        db.analyses.push(a);
        persist();
        return json(res, 201, {analysis: publicAnalysis(a)});
      }

      if (req.method === 'GET' && route.startsWith('/api/analyses/') && route.endsWith('/image')) {
        const u = auth(req, res);
        if (!u) return;
        const a = db.analyses.find(x => x.ref === route.split('/')[3]);
        if (!a || !a.imageFilename || !canViewAnalysis(u, a)) return fail(res, 403, 'Access denied');
        res.writeHead(200, {'Content-Type': 'image/png', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'});
        return fs.createReadStream(path.join(images, a.imageFilename)).pipe(res);
      }

      if (req.method === 'GET' && /^\/api\/analyses\/[^/]+\/frames\/\d+$/.test(route)) {
        const u = auth(req, res);
        if (!u) return;
        const parts = route.split('/');
        const a = db.analyses.find(x => x.ref === parts[3]);
        const index = Number(parts[5]) - 1;
        const frame = a?.frames?.[index];
        if (!a || !frame?.imageFilename || !canViewAnalysis(u, a)) return fail(res, 403, 'Access denied');
        res.writeHead(200, {'Content-Type': 'image/png', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'});
        return fs.createReadStream(path.join(images, frame.imageFilename)).pipe(res);
      }

      if (req.method === 'GET' && /^\/api\/analyses\/[^/]+\/comparisons\/\d+\/(before|after)$/.test(route)) {
        const u = auth(req, res);
        if (!u) return;
        const parts = route.split('/');
        const analysisRef = parts[3];
        const index = Number(parts[5]) - 1;
        const side = parts[6];
        const a = db.analyses.find(x => x.ref === analysisRef);
        const comparison = a?.comparisons?.[index];
        if (!a || !comparison || !canViewAnalysis(u, a)) return fail(res, 403, 'Access denied');

        let filename = comparison[`${side}ImageFilename`];
        const frameRef = comparison[`${side}FrameRef`];
        if (!filename && frameRef) {
          for (const candidate of db.analyses) {
            if (!Array.isArray(candidate.frames)) continue;
            const frame = candidate.frames.find(item => item.ref === frameRef);
            if (frame?.imageFilename) {
              filename = frame.imageFilename;
              break;
            }
          }
        }
        if (!filename) return fail(res, 404, 'Video file not found');
        const filePath = path.join(images, filename);
        if (!fs.existsSync(filePath)) return fail(res, 404, 'Video file not found');
        res.writeHead(200, {'Content-Type': 'image/png', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'});
        return fs.createReadStream(filePath).pipe(res);
      }

      if (req.method === 'GET' && /^\/api\/swimmers\/[^/]+\/progress$/.test(route)) {
        const u = auth(req, res);
        if (!u) return;
        const swimmerRef = decodeURIComponent(route.split('/')[3]);
        const swimmer = db.users.find(user => user.ref === swimmerRef && user.role === 'swimmer');
        if (!swimmer || !canSee(u, swimmer.id)) return fail(res, 403, 'Access denied');
        const analyses = db.analyses
          .filter(a => a.swimmerId === swimmer.id && canViewAnalysis(u, a))
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
          .map(publicAnalysis);
        return json(res, 200, {
          swimmer: publicUser(swimmer),
          analyses
        });
      }

      if (req.method === 'GET' && route === '/api/analyses') {
        const u = auth(req, res);
        if (!u) return;
        return json(res, 200, {analyses: db.analyses.filter(a => canViewAnalysis(u, a)).map(publicAnalysis)});
      }

      if ((req.method === 'PUT' || req.method === 'PATCH') &&
        route.startsWith('/api/analyses/') && route.split('/').length === 4) {
        if (!requireSessionCsrf(req, res)) return;
        const u = auth(req, res, ['trainer']);
        if (!u) return;
        if (!u.approved) return fail(res, 403, 'Trainer approval pending');
        const ref = route.split('/')[3];
        const a = db.analyses.find(item => item.ref === ref);
        if (!a) return fail(res, 404, 'Analysis not found');
        const video = db.videos.find(item => item.id === a.videoId);
        if (!video || !canViewVideo(u, video) || a.swimmerId !== video.swimmerId) {
          return fail(res, 403, 'Access denied');
        }

        const x = JSON.parse((await body(req, 8 * 1024 * 1024)).toString());
        const idempotencyKey = req.headers['idempotency-key'];
        if (typeof idempotencyKey === 'string' && idempotencyKey.length <= 128 &&
          a.editIdempotencyKey === idempotencyKey) {
          return json(res, 200, {analysis: publicAnalysis(a)});
        }
        const baseVersion = Number(x.baseVersion);
        if (!Number.isInteger(baseVersion) || baseVersion !== (Number.isInteger(a.version) ? a.version : 1)) {
          return json(res, 409, {error: 'Analysen er blevet ændret af en anden bruger. Opdatér analysen før du gemmer igen.'});
        }

        const next = {
          comment: typeof x.comment === 'string' ? x.comment.slice(0, 2000) : a.comment,
          overallComment: typeof x.overallComment === 'string' ? x.overallComment.slice(0, 4000) : (a.overallComment || ''),
          worksWell: typeof x.worksWell === 'string' ? x.worksWell.slice(0, 2000) : (a.worksWell || ''),
          improve: typeof x.improve === 'string' ? x.improve.slice(0, 2000) : (a.improve || ''),
          nextFocus: typeof x.nextFocus === 'string' ? x.nextFocus.slice(0, 2000) : (a.nextFocus || ''),
          metrics: x.measurements && typeof x.measurements === 'object' ? x.measurements : (a.metrics || null),
          strokes: Array.isArray(x.strokes) ? x.strokes.filter(Number.isFinite).slice(0, 10000) : a.strokes,
          events: Array.isArray(x.events) ? x.events.filter(e => e && typeof e.type === 'string' && Number.isFinite(e.t)).slice(0, 100) : a.events,
          rotationRules: Array.isArray(x.rotationRules) ? x.rotationRules.slice(0, 50) : a.rotationRules,
          manualRotation: [0, 90, 180, 270].includes(x.manualRotation) ? x.manualRotation : a.manualRotation,
          comparisons: Array.isArray(x.comparisons) ? x.comparisons.slice(0, 100) : (a.comparisons || [])
        };

        const beforeContent = JSON.stringify({
          comment: a.comment, overallComment: a.overallComment, worksWell: a.worksWell,
          improve: a.improve, nextFocus: a.nextFocus, metrics: a.metrics,
          strokes: a.strokes, events: a.events, rotationRules: a.rotationRules,
          manualRotation: a.manualRotation, comparisons: a.comparisons, frames: a.frames
        });
        const afterContent = JSON.stringify({
          ...next,
          frames: x.preserveExistingFrames === true
            ? a.frames
            : (Array.isArray(x.frames) ? x.frames : a.frames)
        });
        if (beforeContent !== afterContent) {
          if (Array.isArray(x.frames) && x.frames.length === 0 && x.preserveExistingFrames !== true) {
            a.frames = [];
          } else if (Array.isArray(x.frames) && x.frames.length > 0) {
            const nextFrames = [];
            for (let index = 0; index < x.frames.length; index++) {
              const frame = x.frames[index];
              if (!frame || typeof frame.comment !== 'string' || frame.comment.length > 2000) {
                return fail(res, 400, 'Invalid image');
              }
              if (typeof frame.ref === 'string' && !frame.image && Array.isArray(a.frames)) {
                const existing = a.frames.find(item => item.ref === frame.ref);
                if (existing) {
                  nextFrames.push({
                    ...existing,
                    comment: frame.comment,
                    worksWell: typeof frame.worksWell === 'string' ? frame.worksWell : (existing.worksWell || ''),
                    improve: typeof frame.improve === 'string' ? frame.improve : (existing.improve || ''),
                    nextFocus: typeof frame.nextFocus === 'string' ? frame.nextFocus : (existing.nextFocus || ''),
                    marks: Array.isArray(frame.marks) ? frame.marks.slice(0, 1000) : existing.marks,
                    measurements: frame.measurements && typeof frame.measurements === 'object'
                      ? frame.measurements : existing.measurements
                  });
                  continue;
                }
              }
              if (typeof frame.image !== 'string' ||
                !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(frame.image)) {
                return fail(res, 400, 'Invalid image');
              }
              const bytes = Buffer.from(frame.image.split(',')[1], 'base64');
              if (bytes.length > 5 * 1024 * 1024 ||
                bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
                return fail(res, 400, 'Invalid PNG');
              }
              const filename = `${a.id}-frame-edit-${Date.now()}-${index + 1}.png`;
              fs.writeFileSync(path.join(images, filename), bytes, {flag: 'wx', mode: 0o600});
              nextFrames.push({
                ref: `${a.ref}-frame-${index + 1}`,
                time: Number.isFinite(frame.time) ? frame.time : null,
                comment: frame.comment,
                worksWell: typeof frame.worksWell === 'string' ? frame.worksWell : '',
                improve: typeof frame.improve === 'string' ? frame.improve : '',
                nextFocus: typeof frame.nextFocus === 'string' ? frame.nextFocus : '',
                marks: Array.isArray(frame.marks) ? frame.marks.slice(0, 1000) : [],
                measurements: frame.measurements && typeof frame.measurements === 'object' ? frame.measurements : null,
                imageFilename: filename
              });
            }
            a.frames = nextFrames;
          }
          Object.assign(a, next);
          a.version = (Number.isInteger(a.version) ? a.version : 1) + 1;
          a.updatedAt = new Date().toISOString();
          a.status = 'Ny';
          if (typeof idempotencyKey === 'string' && idempotencyKey.length <= 128) {
            a.editIdempotencyKey = idempotencyKey.slice(0, 128);
          }
          persist();
        }
        return json(res, 200, {analysis: publicAnalysis(a)});
      }

      if (req.method === 'POST' && route === '/api/analyses/compare') {
        if (!requireSessionCsrf(req, res)) return;
        const u = auth(req, res);
        if (!u) return;
        const x = JSON.parse((await body(req, 1024 * 1024)).toString());
        const before = db.analyses.find(a => a.ref === x.beforeRef);
        const after = db.analyses.find(a => a.ref === x.afterRef);
        if (!before || !after) return fail(res, 404, 'Analysis not found');
        if (before.ref === after.ref) return fail(res, 400, 'The same analysis cannot be compared with itself');
        if (u.role === 'trainer' && !u.approved) return fail(res, 403, 'Trainer approval pending');
        if (!canViewAnalysis(u, before) || !canViewAnalysis(u, after)) {
          return fail(res, 403, 'Access denied');
        }
        if (before.swimmerId !== after.swimmerId) {
          return fail(res, 400, 'Analyses must belong to the same swimmer');
        }
        const beforePublic = publicAnalysis(before);
        const afterPublic = publicAnalysis(after);
        return json(res, 200, {
          before: beforePublic,
          after: afterPublic,
          swimmerRef: beforePublic.swimmerRef
        });
      }

      if (req.method === 'POST' && route.startsWith('/api/analyses/') && route.endsWith('/open')) {
        if (!requireSessionCsrf(req, res)) return;
        const u = auth(req, res, ['swimmer']);
        if (!u) return;
        const ref = route.split('/')[3];
        const a = db.analyses.find(x => x.ref === ref);
        if (!a || a.swimmerId !== u.id) return fail(res, 403, 'Access denied');
        a.status = 'Set';
        persist();
        return json(res, 200, {analysis: publicAnalysis(a)});
      }

      if (req.method === 'POST' && route.startsWith('/api/analyses/') && route.endsWith('/archive')) {
        if (!requireSessionCsrf(req, res)) return;
        const u = auth(req, res, ['swimmer']);
        if (!u) return;
        const ref = route.split('/')[3];
        const a = db.analyses.find(x => x.ref === ref);
        if (!a || a.swimmerId !== u.id) return fail(res, 403, 'Access denied');
        a.status = 'Arkiveret';
        persist();
        return json(res, 200, {analysis: publicAnalysis(a)});
      }

      if (req.method === 'DELETE' && route.startsWith('/api/swimmers/')) {
        if (!requireSessionCsrf(req, res)) return;
        const u = auth(req, res);
        if (!u) return;
        const target = db.users.find(x => x.ref === route.split('/')[3] && x.role === 'swimmer');
        if (!target || u.id !== target.id) return fail(res, 403, 'Deletion not permitted');
        for (const video of db.videos.filter(v => v.swimmerId === target.id)) {
          try {fs.unlinkSync(path.join(media, video.filename));} catch (error) {if (error.code !== 'ENOENT') throw error;}
          if (video.thumbnailFilename) {
            try {fs.unlinkSync(path.join(images, video.thumbnailFilename));} catch (error) {if (error.code !== 'ENOENT') throw error;}
          }
        }
        db.videos = db.videos.filter(v => v.swimmerId !== target.id);
        for (const a of db.analyses.filter(a => a.swimmerId === target.id && a.imageFilename)) {
          try {fs.unlinkSync(path.join(images, a.imageFilename));} catch (error) {if (error.code !== 'ENOENT') throw error;}
        }
        db.analyses = db.analyses.filter(a => a.swimmerId !== target.id);
        db.users = db.users.filter(x => x.id !== target.id);
        persist();
        for (const [key, session] of sessions) if (session.id === target.id) sessions.delete(key);
        return json(res, 200, {deleted: true});
      }

      return fail(res, 404, 'Not found');
    } catch (error) {
      console.error(error);
      if (!res.headersSent) {
        if (error instanceof SyntaxError) return fail(res, 400, 'Forespørgslen indeholder ugyldige data.');
        return fail(res, error.status || 500, error.status ? error.message : 'Server error');
      }
      else res.destroy();
    }
  });
}

const direct = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (direct) {
  const port = Number(process.env.PORT || 8787);
  const host = process.env.AS_HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');
  createServer().listen(port, host, () => console.log(`API listening on ${host}:${port}`));
}
