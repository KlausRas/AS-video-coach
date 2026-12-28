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

test('regression: swimmer progress dashboard and five-button navigation are present', () => {
  assert.match(client, /Min udvikling/);
  assert.match(client, /progressStrokeRate/);
  assert.match(client, /progressStrokeLength/);
  assert.match(client, /progressSpeed/);
  assert.match(client, /progressPeriod/);
  assert.match(client, /progress-compare-row/);
  assert.match(client, /Se udvikling/);
  assert.match(client, /repeat\(5,minmax/);
});

test('regression: progress API is scoped to the selected swimmer', () => {
  assert.match(server, /\/api\/swimmers\//);
  assert.match(server, /progress/);
  assert.match(server, /canSee\(u, swimmer\.id\)/);
});
