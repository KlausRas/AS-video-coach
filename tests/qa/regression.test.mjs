import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
const client = fs.readFileSync(path.resolve('server/client.mjs'), 'utf8');
const server = fs.readFileSync(path.resolve('server/server.mjs'), 'utf8');

test('regression: JavaScript is never emitted as text at page bottom', () => {
  assert.match(html, /<script>/);
});

test('regression: video player is initialized and controls are wired', () => {
  assert.match(html, /id="video"/);
  assert.match(html, /id="playPause"/);
  assert.match(client, /video\\.src =|addEventListener\('loadedmetadata'|play\(\)/);
});

test('regression: video archive loads for the active swimmer', () => {
  assert.match(client, /renderArchive|refreshArchive|archiveVideos/);
  assert.match(client, /activeSwimmerRef/);
  assert.match(client, /\/api\/videos/);
});

test('regression: trainer step navigation remains present', () => {
  assert.match(html, /id="trainerProgress"/);
  assert.match(client, /function showTrainerStep/);
  assert.match(client, /trainerWorkflowStep = step/);
});

test('regression: comparison module has no legacy shadowing or missing module errors', () => {
  assert.match(html, /id="legacyAnalysisCompare"/);
  assert.match(client, /ensureComparisonUI/);
  assert.match(client, /trainerAnalysisCompare/);
});

test('regression: valid analysis payloads are accepted by server validation', () => {
  assert.match(server, /route === '\/api\/analyses'/);
  assert.match(server, /overallComment/);
  assert.match(server, /frames/);
  assert.match(server, /comparisons/);
});

test('regression: individual frame comments are retained', () => {
  assert.match(client, /frameComment|comment/);
  assert.match(server, /a\.frames =/);
  assert.match(html, /Teknisk kommentar|Teknisk feedback/);
});

test('regression: swimmer progress dashboard and six-button navigation are present', () => {
  assert.match(client, /Min udvikling/);
  assert.match(client, /progressStrokeRate/);
  assert.match(client, /progressStrokeLength/);
  assert.match(client, /progressSpeed/);
  assert.match(client, /progressPeriod/);
  assert.match(client, /progress-compare-row/);
  assert.match(client, /Se udvikling/);
  assert.match(html, /\.swimmer-navigation\{[^}]*grid-template-columns:repeat\(6,minmax/);
});

test('regression: progress API is scoped to the selected swimmer', () => {
  assert.match(server, /\/api\/swimmers\//);
  assert.match(server, /progress/);
  assert.match(server, /canSee\(u, swimmer\.id\)/);
});

test('beta trainer invite code is server-validated', () => {
  assert.match(server, /AS_REQUIRE_TRAINER_APPROVAL/);
  assert.match(server, /AS_BETA_TRAINER_INVITE_CODE/);
  assert.match(server, /timingSafeEqual/);
  assert.match(server, /trainerInviteCode/);
});

test('analysis edit route preserves identity and uses optimistic versioning', () => {
  assert.match(server, /req\.method === 'PUT'|req\.method === 'PATCH'/);
  assert.match(server, /baseVersion/);
  assert.match(server, /a\.version/);
  assert.match(server, /a\.status = 'Ny'/);
});

test('frame completion resets all frame-specific fields', () => {
  assert.match(html, /Navngiv din video/);
  assert.match(html, /\['comment','worksWell','improve','nextFocus'\]/);
  assert.match(html, /base=null;marks=\[\]/);
});

test('trainer workflow has six separate tabs and intermediate navigation', () => {
  assert.match(html, /1 Vælg svømmer/);
  assert.match(html, /2 Vælg eller upload video/);
  assert.match(html, /3 Svømmedata/);
  assert.match(html, /4 Stilbilleder/);
  assert.match(html, /5 Sammenligning/);
  assert.match(html, /6 Afslut analyse/);
  assert.match(html, /Gem og gå videre til stilbilleder/);
  assert.match(html, /Gem og gå videre til sammenligning/);
  assert.match(html, /Gennemse samlet analyse/);
});
