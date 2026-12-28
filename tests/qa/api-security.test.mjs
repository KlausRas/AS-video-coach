import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swim-qa-api-'));
process.env.AS_DATA_DIR = dir;
process.env.AS_BOOTSTRAP_TOKEN = 'fiktiv-qa-bootstrap-token';
const {createServer} = await import('../../server/server.mjs');

const server = createServer();
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
test.after(async () => {
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(dir, {recursive: true, force: true});
});

async function request(route, options = {}) {
  const response = await fetch(base + route, options);
  const data = await response.json().catch(() => ({}));
  return {response, data};
}

function cookieHeader(response) {
  const values = typeof response.headers.getSetCookie === 'function'
    ? response.headers.getSetCookie()
    : [response.headers.get('set-cookie') || ''];
  return values.map(value => value.split(';')[0]).filter(Boolean).join('; ');
}

function jsonOptions(method, payload, cookie) {
  const csrf = /(?:^|;\s*)as_csrf=([^;]+)/.exec(cookie || '')?.[1];
  return {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? {Cookie: cookie} : {}),
      ...(csrf ? {'X-CSRF-Token': csrf} : {})
    },
    body: payload ? JSON.stringify(payload) : undefined
  };
}

test('isolated API security: swimmers and pending trainers are restricted', async () => {
  const swimmerA = await request('/api/register', jsonOptions('POST', {
    first: 'QaEmma', initial: 'T', username: 'qa_swimmer_a', password: 'qa-fiktiv-password-1', role: 'swimmer', team: 'AS1'
  }));
  assert.equal(swimmerA.response.status, 201);

  const swimmerB = await request('/api/register', jsonOptions('POST', {
    first: 'QaOliver', initial: 'T', username: 'qa_swimmer_b', password: 'qa-fiktiv-password-2', role: 'swimmer', team: 'AS2'
  }));
  assert.equal(swimmerB.response.status, 201);

  const trainer = await request('/api/register', jsonOptions('POST', {
    first: 'QaTrener', initial: 'T', username: 'qa_trainer', password: 'qa-fiktiv-trainer-123', role: 'trainer', team: 'AS1'
  }));
  assert.equal(trainer.response.status, 201);

  const loginA = await request('/api/login', jsonOptions('POST', {
    username: 'qa_swimmer_a', password: 'qa-fiktiv-password-1'
  }));
  const cookieA = cookieHeader(loginA.response);
  assert.equal(loginA.response.status, 200);

  const loginTrainer = await request('/api/login', jsonOptions('POST', {
    username: 'qa_trainer', password: 'qa-fiktiv-trainer-123'
  }));
  assert.equal(loginTrainer.response.status, 200);

  const pending = await request('/api/pending', {headers: {Cookie: cookieA}});
  assert.equal(pending.response.status, 403);

  const swimmerList = await request('/api/swimmers', {headers: {Cookie: cookieA}});
  assert.equal(swimmerList.response.status, 403);

  const manipulated = await request('/api/videos?swimmerRef=' + encodeURIComponent(swimmerB.data.profile.ref), {
    method: 'POST',
    headers: {
      'Content-Type': 'video/mp4',
      Cookie: cookieA,
      'X-CSRF-Token': /(?:^|;\s*)as_csrf=([^;]+)/.exec(cookieA)?.[1]
    },
    body: Buffer.from([0, 0, 0, 0])
  });
  assert.equal(manipulated.response.status, 403);

  const manipulatedProgress = await request('/api/swimmers/' + encodeURIComponent(swimmerB.data.profile.ref) + '/progress', {
    headers: {Cookie: cookieA}
  });
  assert.equal(manipulatedProgress.response.status, 403);

  const bootstrap = await request('/api/bootstrap/approve-first-trainer/' + trainer.data.profile.ref, {
    method: 'POST',
    headers: {'x-bootstrap-token': 'fiktiv-qa-bootstrap-token'}
  });
  assert.equal(bootstrap.response.status, 200);

  const approvedTrainerLogin = await request('/api/login', jsonOptions('POST', {
    username: 'qa_trainer', password: 'qa-fiktiv-trainer-123'
  }));
  assert.equal(approvedTrainerLogin.response.status, 200);

  const swimmerARef = swimmerA.data.profile.ref;
  const ownList = await request('/api/videos', {headers: {Cookie: cookieA}});
  assert.equal(ownList.response.status, 200);
  assert.ok(ownList.data.videos.every(video => video.swimmerRef === swimmerARef));
});

test('isolated API security: unauthenticated protected routes are denied', async () => {
  for (const route of ['/api/me', '/api/swimmers', '/api/videos', '/api/analyses']) {
    const result = await request(route);
    assert.ok([401, 403].includes(result.response.status));
  }
});
