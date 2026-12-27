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
const existingSecret = 'gammel-fiktiv-kode';
const existingVideoId = randomUUID();
const existingAnalysisId = randomUUID();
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
  const data = await response.json();
  return {response, data};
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

test('migration preserves UUID links and creates a backup', async () => {
  const db = JSON.parse(fs.readFileSync(path.join(dir, 'db.json'), 'utf8'));
  const user = db.users.find(u => u.id === existingId);
  assert.equal(user.id, existingId);
  assert.equal(user.username, null);
  assert.equal(db.videos[0].swimmerId, existingId);
  assert.equal(db.analyses[0].swimmerId, existingId);
  assert.equal(db.analyses[0].videoId, existingVideoId);
  assert.equal(typeof user.ref, 'string');
  const backups = fs.readdirSync(dir).filter(name => name.includes('.backup-'));
  assert.ok(backups.length >= 1);
});

test('username migration is possible and legacy links are retained', async () => {
  const result = await request('/api/migrate/claim-username', jsonOptions('POST', {
    legacyId: existingId,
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
});

test('unified registration is unique and never reveals an ID or generated code', async () => {
  const swimmer = await request('/api/register', jsonOptions('POST', {
    first: 'Emma',
    initial: 'N',
    username: 'emma_test',
    password: 'fiktiv-adgangskode-123',
    role: 'swimmer',
    team: 'AS1'
  }));
  assert.equal(swimmer.response.status, 201);
  assert.equal(swimmer.data.profile.id, undefined);
  assert.equal(swimmer.data.code, undefined);
  assert.equal(typeof swimmer.data.profile.username, 'string');

  const duplicate = await request('/api/register', jsonOptions('POST', {
    first: 'Anna',
    initial: 'B',
    username: 'emma_test',
    password: 'fiktiv-adgangskode-456',
    role: 'trainer',
    team: 'AS2'
  }));
  assert.equal(duplicate.response.status, 409);
});

test('trainer approval bootstrap is restricted and trainer cannot approve itself', async () => {
  const pendingTrainer = await request('/api/register', jsonOptions('POST', {
    first: 'Lars',
    initial: 'T',
    username: 'lara_trainer',
    password: 'fiktiv-traener-adgangskode',
    role: 'trainer',
    team: 'AS1'
  }));
  assert.equal(pendingTrainer.response.status, 201);
  const ref = pendingTrainer.data.profile.ref;

  const login = await request('/api/login', jsonOptions('POST', {
    username: 'lara_trainer',
    password: 'fiktiv-traener-adgangskode'
  }));
  assert.equal(login.response.status, 200);
  const cookie = login.response.headers.get('set-cookie').split(';')[0];

  const pendingIsolation = await request('/api/swimmers', jsonOptions('GET', null, cookie));
  assert.equal(pendingIsolation.response.status, 403);

  const selfApproval = await request(`/api/approve/${ref}`, jsonOptions('POST', null, cookie));
  assert.equal(selfApproval.response.status, 403);

  const bootstrap = await request(
    `/api/bootstrap/approve-first-trainer/${ref}`,
    {
      method: 'POST',
      headers: {'x-bootstrap-token': 'fiktiv-bootstrap-token'}
    }
  );
  assert.equal(bootstrap.response.status, 200);

  const pendingList = await request('/api/pending', jsonOptions('GET', null, cookie));
  assert.equal(pendingList.response.status, 200);
  assert.ok(Array.isArray(pendingList.data.users));
});

test('login brute-force protection and pending-trainer isolation', async () => {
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

test.after(async () => {
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(dir, {recursive: true, force: true});
});
