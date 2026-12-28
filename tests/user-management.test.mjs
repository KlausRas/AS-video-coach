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
    rotationRules: []
  }, globalThis.pendingCookie));
  assert.equal(save.response.status, 201);
  assert.equal(typeof save.data.analysis.ref, 'string');

  const saved = await request('/api/analyses', {headers: {Cookie: globalThis.pendingCookie}});
  assert.equal(saved.response.status, 200);
  assert.ok(saved.data.analyses.some(a => a.ref === save.data.analysis.ref));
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
  assert.match(finalize, /if\(!saved\.analysis\?\.ref\)throw/);
  assert.match(index, /if\(!result\?\.\s*saved\)throw/);
  assert.ok(index.indexOf("if(!result?.saved)throw") < index.indexOf("window.asResetAfterSave?.()"));
  assert.ok(index.indexOf("catch(e)") > index.indexOf("window.asResetAfterSave?.()"));
});

test('archive UI exposes title search, sorting, team/profile filtering and video cards', () => {
  const client = fs.readFileSync(path.join(process.cwd(), 'server/client.mjs'), 'utf8');
  const index = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
  assert.match(client, /video-card-grid|video-card/);
  assert.match(client, /videoSort\.value === 'title'/);
  assert.match(client, /video\.title/);
  assert.match(client, /video\.swimmerRef !== selectedPerson/);
  assert.match(client, /video\.team !== team/);
  assert.match(index, /Videotitel \(3-100 tegn\)/);
  assert.match(index, /accept="video\/mp4,video\/webm,video\/quicktime/);
});

test.after(async () => {
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(dir, {recursive: true, force: true});
});
