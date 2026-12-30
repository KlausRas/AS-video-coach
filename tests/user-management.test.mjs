import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomBytes, scryptSync, randomUUID} from 'node:crypto';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'as-swim-'));
process.env.AS_DATA_DIR = dir;
process.env.AS_BOOTSTRAP_TOKEN = 'fiktiv-bootstrap-token';

function hash(value) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(value, salt, 64).toString('hex');
}

const existingId = randomUUID();
const existingVideoId = randomUUID();
const existingAnalysisId = randomUUID();
const existingSecret = 'gammel-fiktiv-kode';
fs.writeFileSync(path.join(dir, 'db.json'), JSON.stringify({
  users: [{
    id: existingId,
    name: 'Gammel Svømmer',
    team: 'AS1',
    role: 'swimmer',
    approved: true,
    secret: hash(existingSecret)
  }],
  videos: [{
    id: existingVideoId,
    swimmerId: existingId,
    ownerId: existingId,
    filename: 'missing.mp4',
    mime: 'video/mp4',
    bytes: 0,
    createdAt: '2026-01-01T00:00:00.000Z'
  }],
  analyses: [{
    id: existingAnalysisId,
    videoId: existingVideoId,
    swimmerId: existingId,
    trainerId: existingId,
    comment: 'Fiktiv analyse',
    rotationRules: [],
    createdAt: '2026-01-01T00:00:00.000Z'
  }],
  teams: ['AS1', 'AS2', 'AS3', 'AS4']
}), {mode: 0o600});

const {createServer} = await import('../server/server.mjs');
const server = createServer();
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;

async function request(route, options = {}) {
  const response = await fetch(base + route, options);
  const data = await response.json().catch(() => ({}));
  return {response, data};
}

function cookieHeader(response) {
  const values = typeof response.headers.getSetCookie === 'function'
    ? response.headers.getSetCookie()
    : [response.headers.get('set-cookie') || ''];
  return values.map(v => v.split(';')[0]).filter(Boolean).join('; ');
}

function jsonOptions(method, payload, cookie) {
  return {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? {Cookie: cookie} : {})
    },
    body: payload ? JSON.stringify(payload) : undefined
  };
}

function withCsrf(method, payload, cookie) {
  const csrf = /(?:^|;\s*)as_csrf=([^;]+)/.exec(cookie)?.[1];
  return jsonOptions(method, payload, cookie ? `${cookie}` : undefined);
}

function csrfOptions(method, payload, cookie) {
  const csrf = /(?:^|;\s*)as_csrf=([^;]+)/.exec(cookie)?.[1];
  return {
    method,
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookie,
      'X-CSRF-Token': csrf
    },
    body: payload ? JSON.stringify(payload) : undefined
  };
}

test('migration preserves UUID links and creates a backup only on migration', () => {
  const db = JSON.parse(fs.readFileSync(path.join(dir, 'db.json'), 'utf8'));
  const user = db.users.find(u => u.id === existingId);
  assert.equal(user.id, existingId);
  assert.equal(user.username, null);
  assert.equal(user.approved, true);
  assert.equal(db.videos[0].swimmerId, existingId);
  assert.equal(db.videos[0].title, null);
  assert.equal(db.videos[0].thumbnailFilename, null);
  assert.equal(db.videos[0].duration, null);
  assert.equal(db.analyses[0].swimmerId, existingId);
  assert.equal(db.analyses[0].videoId, existingVideoId);
  assert.equal(db.analyses[0].status, 'Ny');
  assert.equal(db.analyses[0].worksWell, '');
  assert.equal(db.analyses[0].improve, '');
  assert.equal(db.analyses[0].nextFocus, '');
  assert.equal(typeof user.ref, 'string');
  assert.equal(fs.readdirSync(dir).filter(name => name.includes('.backup-')).length, 0);
});

test('username migration is proof-based and does not expose or lose internal IDs', async () => {
  const missing = await request('/api/migrate/claim-username', jsonOptions('POST', {
    legacySecret: 'forkert',
    username: 'gammelsvoemmer',
    password: 'fiktiv-nul-tolv-tegn'
  }));
  assert.equal(missing.response.status, 401);

  const result = await request('/api/migrate/claim-username', jsonOptions('POST', {
    legacySecret: existingSecret,
    username: 'gammelsvoemmer',
    password: 'fiktiv-nul-tolv-tegn'
  }));
  assert.equal(result.response.status, 200);
  assert.equal(result.data.profile.id, undefined);
  assert.equal(typeof result.data.profile.ref, 'string');

  const login = await request('/api/login', jsonOptions('POST', {
    username: 'gammelsvoemmer',
    password: 'fiktiv-nul-tolv-tegn'
  }));
  assert.equal(login.response.status, 200);
  const db = JSON.parse(fs.readFileSync(path.join(dir, 'db.json'), 'utf8'));
  assert.equal(db.users.find(u => u.id === existingId).username, 'gammelsvoemmer');
  assert.equal(db.videos[0].id, existingVideoId);
  assert.equal(db.analyses[0].id, existingAnalysisId);
  assert.ok(fs.readdirSync(dir).some(name => name.includes('.backup-')));
});

test('swimmer registration, login and duplicate username', async () => {
  const swimmer = await request('/api/register', jsonOptions('POST', {
    first: 'Emma',
    initial: 'N',
    username: 'emma_test',
    password: 'fiktiv-adgangskode-123',
    role: 'swimmer',
    team: 'AS1'
  }));
  assert.equal(swimmer.response.status, 201);
  assert.equal(swimmer.data.profile.approved, true);
  assert.equal(swimmer.data.profile.id, undefined);

  const duplicate = await request('/api/register', jsonOptions('POST', {
    first: 'Anna',
    initial: 'B',
    username: 'emma_test',
    password: 'fiktiv-adgangskode-456',
    role: 'swimmer',
    team: 'AS2'
  }));
  assert.equal(duplicate.response.status, 409);

  const login = await request('/api/login', jsonOptions('POST', {
    username: 'emma_test',
    password: 'fiktiv-adgangskode-123'
  }));
  assert.equal(login.response.status, 200);
  assert.equal(login.data.user.role, 'swimmer');
  const cookie = cookieHeader(login.response);
  assert.match(cookie, /as_session=/);
  assert.match(cookie, /as_csrf=/);
  globalThis.swimmerCookie = cookie;
  globalThis.swimmerRef = login.data.user.ref;
});

test('swimmer can upload and reopen only own video', async () => {
  const cookie = globalThis.swimmerCookie;
  const mp4 = Buffer.from([0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70]);
  const csrf = /(?:^|;\s*)as_csrf=([^;]+)/.exec(cookie)?.[1];
  const upload = await request(
    '/api/videos?swimmerRef=' + encodeURIComponent(globalThis.swimmerRef)
    + '&title=' + encodeURIComponent('Crawl – undervandsoptagelse')
    + '&duration=12.5',
    {
    method: 'POST',
    headers: {
      'Content-Type': 'video/mp4',
      Cookie: cookie,
      'X-CSRF-Token': csrf
    },
    body: mp4
  });
  assert.equal(upload.response.status, 201);
  assert.equal(upload.data.video.swimmerRef, globalThis.swimmerRef);
  assert.equal(upload.data.video.title, 'Crawl – undervandsoptagelse');
  assert.equal(upload.data.video.duration, 12.5);
  globalThis.ownVideoRef = upload.data.video.ref;

  const list = await request('/api/videos', {headers: {Cookie: cookie}});
  assert.equal(list.response.status, 200);
  assert.ok(list.data.videos.every(v => v.swimmerRef === globalThis.swimmerRef));

  const otherSwimmerRef = JSON.parse(fs.readFileSync(path.join(dir, 'db.json'), 'utf8'))
    .users.find(user => user.id === existingId).ref;
  const forbiddenUpload = await request('/api/videos?swimmerRef=' + encodeURIComponent(otherSwimmerRef), {
    method: 'POST',
    headers: {'Content-Type': 'video/mp4', Cookie: cookie, 'X-CSRF-Token': csrf},
    body: mp4
  });
  assert.equal(forbiddenUpload.response.status, 403);

  const file = await request('/api/videos/' + globalThis.ownVideoRef + '/file', {headers: {Cookie: cookie}});
  assert.equal(file.response.status, 200);

  const other = await request('/api/videos/' + encodeURIComponent(
    JSON.parse(fs.readFileSync(path.join(dir, 'db.json'), 'utf8')).videos[0].ref
  ) + '/file', {headers: {Cookie: cookie}});
  assert.equal(other.response.status, 403);

  const swimmers = await request('/api/swimmers', {headers: {Cookie: cookie}});
  assert.equal(swimmers.response.status, 403);

  const edit = await request('/api/videos/' + encodeURIComponent(globalThis.ownVideoRef),
    csrfOptions('PATCH', {title: 'Butterfly – vending'}, cookie));
  assert.equal(edit.response.status, 200);
  assert.equal(edit.data.video.title, 'Butterfly – vending');

  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64'
  );
  const thumbnail = await request('/api/videos/' + encodeURIComponent(globalThis.ownVideoRef) + '/thumbnail',
    csrfOptions('POST', {image: 'data:image/png;base64,' + png.toString('base64')}, cookie));
  assert.equal(thumbnail.response.status, 200);

  const thumbnailGet = await request('/api/videos/' + encodeURIComponent(globalThis.ownVideoRef) + '/thumbnail',
    {headers: {Cookie: cookie}});
  assert.equal(thumbnailGet.response.status, 200);
  assert.equal(thumbnailGet.response.headers.get('content-type'), 'image/png');

  const noThumbnail = await request('/api/videos/' + encodeURIComponent(
    JSON.parse(fs.readFileSync(path.join(dir, 'db.json'), 'utf8')).videos[0].ref
  ) + '/thumbnail', {headers: {Cookie: cookie}});
  assert.equal(noThumbnail.response.status, 403);
});

test('pending trainer uploads privately and cannot access swimmers or approve', async () => {
  const trainer = await request('/api/register', jsonOptions('POST', {
    first: 'Lars',
    initial: 'T',
    username: 'lara_trainer',
    password: 'fiktiv-traener-adgangskode',
    role: 'trainer',
    team: 'AS1'
  }));
  assert.equal(trainer.response.status, 201);
  globalThis.pendingTrainerRef = trainer.data.profile.ref;

  const login = await request('/api/login', jsonOptions('POST', {
    username: 'lara_trainer',
    password: 'fiktiv-traener-adgangskode'
  }));
  assert.equal(login.response.status, 200);
  const cookie = cookieHeader(login.response);
  const csrf = /(?:^|;\s*)as_csrf=([^;]+)/.exec(cookie)?.[1];
  globalThis.pendingCookie = cookie;

  const mp4 = Buffer.from([0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70]);
  const upload = await request('/api/videos?swimmerRef=' + encodeURIComponent(globalThis.pendingTrainerRef), {
    method: 'POST',
    headers: {'Content-Type': 'video/mp4', Cookie: cookie, 'X-CSRF-Token': csrf},
    body: mp4
  });
  assert.equal(upload.response.status, 201);
  assert.equal(upload.data.video.swimmerRef, null);
  assert.equal(upload.data.video.ownerRef, globalThis.pendingTrainerRef);
  assert.match(upload.data.video.title, /^Video – /);

  const ownList = await request('/api/videos', {headers: {Cookie: cookie}});
  assert.equal(ownList.response.status, 200);
  assert.ok(ownList.data.videos.every(v => v.ownerRef === globalThis.pendingTrainerRef));
  if (ownList.data.videos.length) {
    const placeholder = await request('/api/videos/' + encodeURIComponent(ownList.data.videos[0].ref) + '/thumbnail',
      {headers: {Cookie: cookie}});
    assert.equal(placeholder.response.status, 200);
    assert.equal(placeholder.response.headers.get('content-type'), 'image/svg+xml; charset=utf-8');
  }

  const swimmers = await request('/api/swimmers', {headers: {Cookie: cookie}});
  assert.equal(swimmers.response.status, 403);

  const selfApprove = await request('/api/approve/' + globalThis.pendingTrainerRef,
    csrfOptions('POST', null, cookie));
  assert.equal(selfApprove.response.status, 403);
});

test('bootstrap approves first trainer and trainer can approve other trainers', async () => {
  const bootstrap = await request(
    '/api/bootstrap/approve-first-trainer/' + globalThis.pendingTrainerRef,
    {method: 'POST', headers: {'x-bootstrap-token': 'fiktiv-bootstrap-token'}}
  );
  assert.equal(bootstrap.response.status, 200);

  const swimmers = await request('/api/swimmers', {headers: {Cookie: globalThis.pendingCookie}});
  assert.equal(swimmers.response.status, 200);

  const second = await request('/api/register', jsonOptions('POST', {
    first: 'Maja',
    initial: 'H',
    username: 'maja_trainer',
    password: 'anden-fiktiv-traenerkode',
    role: 'trainer',
    team: 'AS2'
  }));
  assert.equal(second.response.status, 201);
  const approve = await request('/api/approve/' + second.data.profile.ref,
    csrfOptions('POST', null, globalThis.pendingCookie));
  assert.equal(approve.response.status, 200);

  const secondLogin = await request('/api/login', jsonOptions('POST', {
    username: 'maja_trainer',
    password: 'anden-fiktiv-traenerkode'
  }));
  assert.equal(secondLogin.response.status, 200);
});

test('approved trainer can save and reopen an analysis', async () => {
  const swimmerId = globalThis.swimmerRef;
  const upload = await request('/api/videos?swimmerRef=' + encodeURIComponent(swimmerId), {
    method: 'POST',
    headers: {'Content-Type': 'video/mp4', Cookie: globalThis.pendingCookie, 'X-CSRF-Token': /(?:^|;\s*)as_csrf=([^;]+)/.exec(globalThis.pendingCookie)?.[1]},
    body: Buffer.from([0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70])
  });
  assert.equal(upload.response.status, 201);

  const save = await request('/api/analyses', csrfOptions('POST', {
    videoRef: upload.data.video.ref,
    comment: 'Fiktiv teknisk kommentar',
    worksWell: 'God kropsposition gennem hele armtaget.',
    improve: 'Albuen falder for tidligt under catch-fasen.',
    nextFocus: 'Arbejd med høj albue i undervandsfasen.',
    rotationRules: [
      {start: 1.25, end: 4.5, angle: 90},
      {start: 4.5, end: 8, angle: 270}
    ],
    manualRotation: 180
  }, globalThis.pendingCookie));
  assert.equal(save.response.status, 201);
  assert.equal(typeof save.data.analysis.ref, 'string');
  assert.equal(save.data.analysis.status, 'Ny');
  assert.equal(save.data.analysis.worksWell, 'God kropsposition gennem hele armtaget.');
  assert.equal(save.data.analysis.improve, 'Albuen falder for tidligt under catch-fasen.');
  assert.equal(save.data.analysis.nextFocus, 'Arbejd med høj albue i undervandsfasen.');
  assert.equal(save.data.analysis.manualRotation, 180);
  assert.equal(save.data.analysis.rotationRules.length, 2);
  globalThis.structuredAnalysisRef = save.data.analysis.ref;

  const saved = await request('/api/analyses', {headers: {Cookie: globalThis.pendingCookie}});
  assert.equal(saved.response.status, 200);
  assert.ok(saved.data.analyses.some(a => a.ref === save.data.analysis.ref));
});

test('rotation settings are isolated per analysis and reject invalid values', async () => {
  const upload = await request('/api/videos?swimmerRef=' + encodeURIComponent(globalThis.swimmerRef), {
    method: 'POST',
    headers: {'Content-Type': 'video/mp4', Cookie: globalThis.pendingCookie, 'X-CSRF-Token': /(?:^|;\s*)as_csrf=([^;]+)/.exec(globalThis.pendingCookie)?.[1]},
    body: Buffer.from([0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70])
  });
  assert.equal(upload.response.status, 201);

  const one = await request('/api/analyses', csrfOptions('POST', {
    videoRef: upload.data.video.ref,
    comment: 'Fiktiv første rotationsanalyse',
    rotationRules: [{start: 0, end: 3, angle: 90}],
    manualRotation: 90
  }, globalThis.pendingCookie));
  assert.equal(one.response.status, 201);

  const two = await request('/api/analyses', csrfOptions('POST', {
    videoRef: upload.data.video.ref,
    comment: 'Fiktiv anden rotationsanalyse',
    rotationRules: [{start: 0, end: 3, angle: 270}],
    manualRotation: 270
  }, globalThis.pendingCookie));
  assert.equal(two.response.status, 201);
  assert.equal(one.data.analysis.manualRotation, 90);
  assert.equal(two.data.analysis.manualRotation, 270);
  assert.notDeepEqual(one.data.analysis.rotationRules, two.data.analysis.rotationRules);

  const invalid = await request('/api/analyses', csrfOptions('POST', {
    videoRef: upload.data.video.ref,
    comment: 'Ugyldig rotation',
    rotationRules: [{start: 3, end: 1, angle: 45}],
    manualRotation: 45
  }, globalThis.pendingCookie));
  assert.equal(invalid.response.status, 400);

  const swimmerView = await request('/api/analyses', {headers: {Cookie: globalThis.swimmerCookie}});
  const seenOne = swimmerView.data.analyses.find(a => a.ref === one.data.analysis.ref);
  const seenTwo = swimmerView.data.analyses.find(a => a.ref === two.data.analysis.ref);
  assert.equal(seenOne.manualRotation, 90);
  assert.equal(seenOne.rotationRules[0].angle, 90);
  assert.equal(seenTwo.manualRotation, 270);
  assert.equal(seenTwo.rotationRules[0].angle, 270);
});

test('structured feedback is optional and missing feedback remains readable', async () => {
  const upload = await request('/api/videos?swimmerRef=' + encodeURIComponent(globalThis.swimmerRef), {
    method: 'POST',
    headers: {'Content-Type': 'video/mp4', Cookie: globalThis.pendingCookie, 'X-CSRF-Token': /(?:^|;\s*)as_csrf=([^;]+)/.exec(globalThis.pendingCookie)?.[1]},
    body: Buffer.from([0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70])
  });
  const save = await request('/api/analyses', csrfOptions('POST', {
    videoRef: upload.data.video.ref,
    comment: 'Kun eksisterende kommentarfelt',
    rotationRules: []
  }, globalThis.pendingCookie));
  assert.equal(save.response.status, 201);
  assert.equal(save.data.analysis.status, 'Ny');
  assert.equal(save.data.analysis.worksWell, '');
  assert.equal(save.data.analysis.improve, '');
  assert.equal(save.data.analysis.nextFocus, '');

  const swimmerView = await request('/api/analyses', {headers: {Cookie: globalThis.swimmerCookie}});
  assert.equal(swimmerView.response.status, 200);
  const shown = swimmerView.data.analyses.find(a => a.ref === save.data.analysis.ref);
  assert.ok(shown);
  assert.equal(shown.comment, 'Kun eksisterende kommentarfelt');
});

test('swimmer read status transitions, archive and reopen are enforced by server', async () => {
  const ref = globalThis.structuredAnalysisRef;
  const before = await request('/api/analyses', {headers: {Cookie: globalThis.swimmerCookie}});
  const own = before.data.analyses.find(a => a.ref === ref);
  assert.equal(own.status, 'Ny');

  const trainerArchiveAttempt = await request('/api/analyses/' + encodeURIComponent(ref) + '/archive',
    csrfOptions('POST', null, globalThis.pendingCookie));
  assert.equal(trainerArchiveAttempt.response.status, 403);

  const opened = await request('/api/analyses/' + encodeURIComponent(ref) + '/open',
    csrfOptions('POST', null, globalThis.swimmerCookie));
  assert.equal(opened.response.status, 200);
  assert.equal(opened.data.analysis.status, 'Set');

  const archived = await request('/api/analyses/' + encodeURIComponent(ref) + '/archive',
    csrfOptions('POST', null, globalThis.swimmerCookie));
  assert.equal(archived.response.status, 200);
  assert.equal(archived.data.analysis.status, 'Arkiveret');

  const reopened = await request('/api/analyses/' + encodeURIComponent(ref) + '/open',
    csrfOptions('POST', null, globalThis.swimmerCookie));
  assert.equal(reopened.response.status, 200);
  assert.equal(reopened.data.analysis.status, 'Set');

  const trainerView = await request('/api/analyses', {headers: {Cookie: globalThis.pendingCookie}});
  const trainerSeesStatus = trainerView.data.analyses.find(a => a.ref === ref);
  assert.equal(trainerSeesStatus.status, 'Set');
});

test('swimmer cannot open or archive another swimmer analysis', async () => {
  const db = JSON.parse(fs.readFileSync(path.join(dir, 'db.json'), 'utf8'));
  const legacy = db.analyses.find(a => a.id === existingAnalysisId);
  assert.ok(legacy);

  const create = await request('/api/analyses', csrfOptions('POST', {
    videoRef: globalThis.ownVideoRef,
    comment: 'Må ikke ændres af svømmeren'
  }, globalThis.swimmerCookie));
  assert.equal(create.response.status, 403);

  const list = await request('/api/analyses', {headers: {Cookie: globalThis.swimmerCookie}});
  assert.ok(list.data.analyses.every(analysis => analysis.swimmerRef === globalThis.swimmerRef));
  assert.equal(list.data.analyses.some(analysis => analysis.ref === legacy.ref), false);

  const open = await request('/api/analyses/' + encodeURIComponent(legacy.ref) + '/open',
    csrfOptions('POST', null, globalThis.swimmerCookie));
  assert.equal(open.response.status, 403);

  const archive = await request('/api/analyses/' + encodeURIComponent(legacy.ref) + '/archive',
    csrfOptions('POST', null, globalThis.swimmerCookie));
  assert.equal(archive.response.status, 403);
});

test('server-backed comparison accepts two analyses from same swimmer and rejects mixed swimmers', async () => {
  const beforeVideo = await request('/api/videos?swimmerRef=' + encodeURIComponent(globalThis.swimmerRef)
    + '&title=' + encodeURIComponent('Fiktiv crawl A'), {
    method: 'POST',
    headers: {'Content-Type': 'video/mp4', Cookie: globalThis.pendingCookie,
      'X-CSRF-Token': /(?:^|;\s*)as_csrf=([^;]+)/.exec(globalThis.pendingCookie)?.[1]},
    body: Buffer.from([0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70])
  });
  const afterVideo = await request('/api/videos?swimmerRef=' + encodeURIComponent(globalThis.swimmerRef)
    + '&title=' + encodeURIComponent('Fiktiv crawl B'), {
    method: 'POST',
    headers: {'Content-Type': 'video/mp4', Cookie: globalThis.pendingCookie,
      'X-CSRF-Token': /(?:^|;\s*)as_csrf=([^;]+)/.exec(globalThis.pendingCookie)?.[1]},
    body: Buffer.from([0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70])
  });
  assert.equal(beforeVideo.response.status, 201);
  assert.equal(afterVideo.response.status, 201);

  const beforeSave = await request('/api/analyses', csrfOptions('POST', {
    videoRef: beforeVideo.data.video.ref,
    comment: 'Før-kommentar',
    worksWell: 'Stabil venstre arm.',
    improve: '',
    nextFocus: 'Før træning',
    rotationRules: [],
    measurements: {cycles: 20, seconds: 10, distance: 25, rate: 120, length: 1.25, speed: 2.5},
    strokes: [1, 2, 3],
    events: [{type: 'start', t: 0}, {type: 'breakout', t: 3.2}, {type: 'finish', t: 28}]
  }, globalThis.pendingCookie));
  const afterSave = await request('/api/analyses', csrfOptions('POST', {
    videoRef: afterVideo.data.video.ref,
    comment: 'Efter-kommentar',
    worksWell: '',
    improve: 'Højere tempo i vendingen.',
    nextFocus: '',
    rotationRules: [],
    measurements: {cycles: 18, seconds: 9, distance: 25, rate: 120, length: 1.39, speed: 2.78},
    strokes: [1, 2, 3, 4],
    events: [{type: 'start', t: 0}, {type: 'breakout', t: 2.8}, {type: 'finish', t: 25}]
  }, globalThis.pendingCookie));
  assert.equal(beforeSave.response.status, 201);
  assert.equal(afterSave.response.status, 201);
  globalThis.beforeCompareRef = beforeSave.data.analysis.ref;
  globalThis.afterCompareRef = afterSave.data.analysis.ref;

  const compare = await request('/api/analyses/compare', csrfOptions('POST', {
    beforeRef: beforeSave.data.analysis.ref,
    afterRef: afterSave.data.analysis.ref
  }, globalThis.pendingCookie));
  assert.equal(compare.response.status, 200);
  assert.equal(compare.data.before.swimmerRef, compare.data.after.swimmerRef);
  assert.equal(compare.data.before.measurements.rate, 120);
  assert.equal(compare.data.after.measurements.length, 1.39);
  assert.equal(compare.data.before.breakoutTime, 3.2);
  assert.equal(compare.data.after.raceTime, 25);
  assert.equal(compare.data.before.swimmerName, 'Emma N.');
  assert.equal(compare.data.before.id, undefined);
  assert.equal(compare.data.after.id, undefined);

  const otherSwimmer = await request('/api/register', jsonOptions('POST', {
    first: 'Anna',
    initial: 'K',
    username: 'anna_compare',
    password: 'fiktiv-anden-adgangskode',
    role: 'swimmer',
    team: 'AS2'
  }));
  assert.equal(otherSwimmer.response.status, 201);
  const otherLogin = await request('/api/login', jsonOptions('POST', {
    username: 'anna_compare',
    password: 'fiktiv-anden-adgangskode'
  }));
  const otherRef = otherSwimmer.data.profile.ref;
  const otherCookie = cookieHeader(otherLogin.response);

  const otherVideo = await request('/api/videos?swimmerRef=' + encodeURIComponent(otherRef), {
    method: 'POST',
    headers: {'Content-Type': 'video/mp4', Cookie: otherCookie,
      'X-CSRF-Token': /(?:^|;\s*)as_csrf=([^;]+)/.exec(otherCookie)?.[1]},
    body: Buffer.from([0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70])
  });
  assert.equal(otherVideo.response.status, 201);

  const db = JSON.parse(fs.readFileSync(path.join(dir, 'db.json'), 'utf8'));
  const legacyRef = db.analyses.find(a => a.id === existingAnalysisId)?.ref;
  const mixed = await request('/api/analyses/compare', csrfOptions('POST', {
    beforeRef: beforeSave.data.analysis.ref,
    afterRef: legacyRef
  }, globalThis.pendingCookie));
  assert.equal(mixed.response.status, 400);
});

test('comparison enforces swimmer ownership and pending trainer access', async () => {
  const swimmerCompare = await request('/api/analyses/compare', csrfOptions('POST', {
    beforeRef: globalThis.beforeCompareRef,
    afterRef: globalThis.afterCompareRef
  }, globalThis.swimmerCookie));
  assert.equal(swimmerCompare.response.status, 200);

  const pending = await request('/api/register', jsonOptions('POST', {
    first: 'Nina',
    initial: 'P',
    username: 'nina_pending',
    password: 'fiktiv-afventende-kode',
    role: 'trainer',
    team: 'AS3'
  }));
  assert.equal(pending.response.status, 201);
  const pendingLogin = await request('/api/login', jsonOptions('POST', {
    username: 'nina_pending',
    password: 'fiktiv-afventende-kode'
  }));
  assert.equal(pendingLogin.response.status, 200);
  const pendingCookie = cookieHeader(pendingLogin.response);
  const denied = await request('/api/analyses/compare', csrfOptions('POST', {
    beforeRef: globalThis.beforeCompareRef,
    afterRef: globalThis.afterCompareRef
  }, pendingCookie));
  assert.equal(denied.response.status, 403);
});

test('comparison rejects selecting the same analysis twice', async () => {
  const ref = globalThis.beforeCompareRef;
  const result = await request('/api/analyses/compare', csrfOptions('POST', {
    beforeRef: ref,
    afterRef: ref
  }, globalThis.pendingCookie));
  assert.equal(result.response.status, 400);
  assert.match(result.data.error, /samme analyse/i);
});

test('login brute-force protection rejects repeated failures', async () => {
  for (let i = 0; i < 5; i++) {
    await request('/api/login', jsonOptions('POST', {
      username: 'brute_target',
      password: 'forkert'
    }));
  }
  const blocked = await request('/api/login', jsonOptions('POST', {
    username: 'brute_target',
    password: 'forkert'
  }));
  assert.equal(blocked.response.status, 429);
});

test('frontend reset is gated by confirmed server save and preserves work on failure', () => {
  const finalize = fs.readFileSync(path.join(process.cwd(), 'server/finalize.mjs'), 'utf8');
  const index = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
  const client = fs.readFileSync(path.join(process.cwd(), 'server/client.mjs'), 'utf8');
  assert.match(finalize, /if\(!saved\.analysis\?\.ref\)throw/);
  assert.match(finalize, /worksWell:analysis\.worksWell/);
  assert.match(finalize, /nextFocus:analysis\.nextFocus/);
  assert.match(client, /if\s*\(!result\?\.\s*saved\)\s*throw/);
  assert.match(client, /if\s*\(!result\?\.\s*saved\)[\s\S]*?window\.asResetAfterSave\?\.\(\)/);
  assert.match(index, /Det fungerer godt/);
  assert.match(index, /Det kan forbedres/);
  assert.match(index, /Fokus til næste træning/);
});

test('archive UI exposes title search, sorting, team/profile filtering and video cards', () => {
  const client = fs.readFileSync(path.join(process.cwd(), 'server/client.mjs'), 'utf8');
  const index = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
  assert.match(client, /video-card-grid|video-card/);
  assert.match(client, /Nyeste videoer først/);
  assert.match(client, /video\.title/);
  assert.match(client, /video\.swimmerRef !== selectedPerson/);
  assert.match(client, /teamFilter/);
  assert.match(client, /Status: /);
  assert.doesNotMatch(client, /Arkivér analyse/);
  assert.match(client, /analysis\.status === 'Ny'/);
  assert.match(index, /Videotitel \(3-100 tegn\)/);
  assert.match(index, /accept="video\/mp4,video\/webm,video\/quicktime/);
});

test('swimmer dashboard fixes expose compact analyses, thumbnail recovery and restricted playback', () => {
  const client = fs.readFileSync(path.join(process.cwd(), 'server/client.mjs'), 'utf8');
  const index = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
  assert.match(client, /accountName.*insertAdjacentElement/s);
  assert.match(client, /accountHeading\.textContent = 'Mine videoer'/);
  assert.match(client, /Mine nye analyser/);
  assert.match(client, /Tidligere analyser/);
  assert.match(client, /Åbn analyse/);
  assert.match(client, /fuldt annoteret stilbillede|Fuldt annoteret stilbillede/);
  assert.match(client, /analysis-card-grid/);
  assert.match(client, /generateAndSaveThumbnail/);
  assert.match(client, /loadeddata/);
  assert.match(client, /probe\.videoWidth/);
  assert.match(client, /Opdater miniature/);
  assert.match(client, /video\.src = '\/api\/videos\/'/);
  assert.match(client, /video\.onerror/);
  assert.match(client, /swimmer-player-only/);
  assert.match(client, /swimmer-player-only #videoSection \.swim-rail\{display:none!important\}/);
  assert.match(index, /max-width:320px/);
  assert.doesNotMatch(index, /Mit arbejdsområde/);
});

test('approved swimmers receive four separate personal sections and read-only profile details', () => {
  const client = fs.readFileSync(path.join(process.cwd(), 'server/client.mjs'), 'utf8');
  const server = fs.readFileSync(path.join(process.cwd(), 'server/server.mjs'), 'utf8');
  for (const label of ['Upload video', 'Mine analyser', 'Mine videoer', 'Min profil']) {
    assert.ok(client.includes(`['${label}'`), `navigation includes ${label}`);
  }
  assert.match(client, /function createSwimmerDashboard/);
  assert.match(client, /section\.panel\.hidden = section\.panel !== panel/);
  assert.match(client, /me\.role === 'trainer' && video\.ownerRef === me\.ref/);
  assert.match(client, /Kontostatus/);
  assert.match(client, /profile\.append\(details, logout\)/);
  assert.match(client, /Afspil video/);
  assert.match(client, /Analyse tilgængelig/);
  assert.match(server, /if \(u\.role === 'swimmer'\) return u\.approved && analysis\.swimmerId === u\.id/);
  assert.match(server, /if \(u\.role === 'swimmer'\) return u\.approved && video\.swimmerId === u\.id/);
});

test('comparison UI preserves independent image adjustments and displays feedback and measurements', () => {
  const client = fs.readFileSync(path.join(process.cwd(), 'server/client.mjs'), 'utf8');
  const finalize = fs.readFileSync(path.join(process.cwd(), 'server/finalize.mjs'), 'utf8');
  assert.match(client, /Sammenligning af stilbilleder/);
  assert.match(client, /comparisonImage1Select/);
  assert.match(client, /comparisonImage2Select/);
  assert.match(client, /Før\/efter-skyder/);
  assert.match(client, /compare-overlay/);
  assert.match(client, /Nulstil zoom og position/);
  assert.match(client, /state\.mode/);
  assert.match(client, /state\.before/);
  assert.match(client, /state\.after/);
  assert.match(client, /Det fungerer godt/);
  assert.match(client, /Tagfrekvens/);
  assert.match(client, /Antal registrerede tag/);
  assert.match(client, /Ikke sammenlignelig/);
  assert.match(finalize, /measurements:analysis\.metrics/);
  assert.match(finalize, /strokes:Array\.isArray/);
});

test('mobile and touch requirements are represented in the frontend', () => {
  const index = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
  const portal = fs.readFileSync(path.join(process.cwd(), 'server/portal.html'), 'utf8');
  assert.match(index, /viewport-fit=cover/);
  assert.match(index, /overflow-x:hidden/);
  assert.match(index, /min-height:44px/);
  assert.match(index, /font-size:16px/);
  assert.match(index, /capture="environment"/);
  assert.match(index, /e\.preventDefault\(\)/);
  assert.match(index, /touch-action:none/);
  assert.match(index, /aria-live="polite"/);
  assert.match(portal, /min-height:44px/);
  assert.match(portal, /font-size:16px/);
});

test('portal and app expose the requested role, login and upload experience', () => {
  const portal = fs.readFileSync(path.join(process.cwd(), 'server/portal.html'), 'utf8');
  const index = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
  const client = fs.readFileSync(path.join(process.cwd(), 'server/client.mjs'), 'utf8');
  assert.match(portal, /auth-grid/);
  assert.match(portal, /Velkommen,.+result\.user\.name/);
  assert.match(portal, /location\.replace\('\/app'\)/);
  assert.match(portal, /Profilen er oprettet\. Du kan nu logge ind\./);
  assert.doesNotMatch(portal, />Log ud</);
  assert.doesNotMatch(portal, /Åbn videoanalyse/);
  assert.match(index, /Upload ny video/);
  assert.match(index, /Vælg eksisterende video/);
  assert.match(index, /Aktuel videoanalyse/);
  assert.match(index, /Vælg gemt video/);
  assert.match(index, /Skift svømmer/);
  assert.match(index, /Log ud/);
  assert.match(client, /Uploadfejl:/);
  assert.match(client, /Fil og titel er bevaret/);
  assert.match(client, /Den samme analyse kan ikke vælges/);
});

test('video range requests support mobile Safari seeking and protected CSRF writes', async () => {
  const videoRef = globalThis.ownVideoRef;
  const cookie = globalThis.swimmerCookie;
  assert.ok(videoRef);

  const full = await request('/api/videos/' + encodeURIComponent(videoRef) + '/file', {
    headers: {Cookie: cookie}
  });
  assert.equal(full.response.status, 200);

  const range = await request('/api/videos/' + encodeURIComponent(videoRef) + '/file', {
    headers: {Cookie: cookie, Range: 'bytes=0-3'}
  });
  assert.equal(range.response.status, 206);
  assert.match(range.response.headers.get('content-range'), /^bytes 0-3\/8$/);
  assert.equal(range.response.headers.get('accept-ranges'), 'bytes');

  const missingCsrf = await request('/api/analyses', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookie
    },
    body: JSON.stringify({videoRef, comment: 'Må ikke gemmes'})
  });
  assert.equal(missingCsrf.response.status, 403);
});

test('API errors intended for users are translated or never expose technical internals', async () => {
  const invalid = await request('/api/login', jsonOptions('POST', {
    username: 'missing-user',
    password: 'forkert'
  }));
  assert.equal(invalid.response.status, 401);
  assert.match(invalid.data.error, /brugernavn|adgangskode/);

  const malformed = await request('/api/register', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: '{'
  });
  assert.equal(malformed.response.status, 400);
  assert.doesNotMatch(malformed.data.error, /\bSyntaxError\b|Unexpected|token\b/i);
});

test('swimmer video list includes analyzed and unanalyzed videos while keeping ownership', async () => {
  const videos = await request('/api/videos', {headers: {Cookie: globalThis.swimmerCookie}});
  const analyses = await request('/api/analyses', {headers: {Cookie: globalThis.swimmerCookie}});
  assert.equal(videos.response.status, 200);
  assert.equal(analyses.response.status, 200);
  assert.ok(videos.data.videos.length > 1);
  assert.ok(videos.data.videos.every(video => video.swimmerRef === globalThis.swimmerRef));
  const analyzedRefs = new Set(analyses.data.analyses.map(analysis => analysis.videoRef));
  assert.ok(videos.data.videos.some(video => analyzedRefs.has(video.ref)));
  assert.ok(videos.data.videos.some(video => !analyzedRefs.has(video.ref)));
});

test('profile API returns the swimmer identity and logout invalidates the session', async () => {
  const cookie = globalThis.swimmerCookie;
  const profile = await request('/api/me', {headers: {Cookie: cookie}});
  assert.equal(profile.response.status, 200);
  assert.equal(profile.data.user.name, 'Emma N.');
  assert.equal(profile.data.user.team, 'AS1');
  assert.equal(profile.data.user.role, 'swimmer');
  assert.equal(profile.data.user.approved, true);
  assert.equal(profile.data.user.id, undefined);

  const logout = await request('/api/logout', csrfOptions('POST', null, cookie));
  assert.equal(logout.response.status, 200);
  assert.equal(logout.data.ok, true);
  const afterLogout = await request('/api/me', {headers: {Cookie: cookie}});
  assert.equal(afterLogout.response.status, 401);
});

test.after(async () => {
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(dir, {recursive: true, force: true});
});
