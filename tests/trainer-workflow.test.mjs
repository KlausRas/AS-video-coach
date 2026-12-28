import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
const client = fs.readFileSync(path.resolve('server/client.mjs'), 'utf8');
const server = fs.readFileSync(path.resolve('server/server.mjs'), 'utf8');

test('trainer swimmer search and swimmer count are removed', () => {
  assert.doesNotMatch(html + client, /Søg efter svømmer|svømmer\(e\) i oversigten|Søg i videoarkiv/i);
  assert.match(html, /accountHeading">Vælg svømmer/);
  assert.match(client, /teamFilter/);
  assert.match(client, /personSelect/);
});

test('active swimmer selection gates trainer material', () => {
  assert.match(client, /let activeSwimmerRef = null/);
  assert.match(client, /activeSwimmerRef = \$\('person'\)\.value/);
  assert.match(client, /activeSwimmerRef = null/);
  assert.match(client, /const selectedPerson = activeSwimmerRef/);
  assert.match(client, /asHasUnsavedWork/);
});

test('switch swimmer clears active video and analysis areas', () => {
  assert.match(client, /Skift svømmer/);
  assert.ok(client.includes("$('videoChoiceSection').hidden = true"));
  assert.match(client, /video\.removeAttribute\('src'\)/);
  assert.match(client, /window\.asResetAfterSave/);
});

test('video choice has existing and upload options', () => {
  assert.match(html, /Vælg eksisterende video/);
  assert.match(html, /Åbn video til analyse/);
  assert.match(html, /Upload ny video/);
  assert.match(html, /id="openAnalysisVideo"/);
  assert.match(html, /Upload video/);
});

test('existing videos show title and date and sort newest first', () => {
  assert.match(client, /addDetail\('Upload', formatDate/);
  assert.match(client, /addDetail\('Varighed'/);
  assert.match(client, /\['newest', 'Nyeste videoer først'\]/);
  assert.match(client, /videoSort\.value === 'oldest' \? 1 : -1/);
});

test('trainer workspace uses the required section order', () => {
  const account = html.indexOf('id="accountPanel"');
  const choice = html.indexOf('id="videoChoiceSection"');
  const upload = html.indexOf('id="uploadSection"');
  const video = html.indexOf('id="videoSection"');
  const draw = html.indexOf('id="drawSection"');
  const measure = html.indexOf('id="measureSection"');
  assert.ok(account < choice && choice < upload && upload < video);
  assert.ok(video < draw && draw < measure);
  assert.ok(measure < html.indexOf('4. Analysehistorik'));
  assert.match(client, /comparison\.after\(archive\)/);
});

test('manual rotation has left, right and reset controls', () => {
  assert.match(html, /id="rotateLeft"/);
  assert.match(html, /id="rotateRight"/);
  assert.match(html, /id="rotateReset"/);
  assert.ok(html.includes('manualRotation=reset?0:(manualRotation+delta+360)%360'));
  assert.ok(html.includes("v.style.transform='rotate('+rotation+'deg)'"));
});

test('automatic rotation applies on timeupdate and seeked', () => {
  assert.match(html, /function applyRotationAtTime/);
  assert.match(html, /v\.addEventListener\('timeupdate',applyRotationAtTime\)/);
  assert.match(html, /v\.addEventListener\('seeked',applyRotationAtTime\)/);
  assert.match(html, /const next=r\?r\.angle:manualRotation/);
});

test('manual and interval rotations are included in saved analyses', () => {
  assert.match(html, /manualRotation:window\.asGetManualRotation/);
  assert.ok(client.includes('manualRotation: analysis.manualRotation'));
  assert.match(client, /window\.asPendingManualRotation/);
  assert.ok(server.includes('manualRotation: [0, 90, 180, 270]'));
  assert.match(server, /Invalid manual rotation/);
});

test('swimmer viewing does not expose rotation controls', () => {
  assert.match(html, /\.swimmer-player-only #rotateLeft/);
  assert.match(html, /\.swimmer-player-only #rotateReset/);
  assert.match(html, /swimmer-player-only/);
});

test('existing analysis features remain wired', () => {
  for (const feature of [
    'Hurtig analyse', 'Avanceret analyse', 'Tag stilbillede',
    'Tegn', 'Svømmedata', 'Gem analyse i demo', 'Sammenlign',
    'Permanent lagring'
  ]) {
    assert.ok(html.includes(feature) || client.includes(feature) || fs.readFileSync(path.resolve('server/finalize.mjs'), 'utf8').includes(feature));
  }
});

test('approved trainer has five-step workflow and one active step', () => {
  assert.match(html, /id="trainerProgress"/);
  for (const label of ['Vælg svømmer', 'Vælg video', 'Analysér', 'Sammenlign', 'Gem analyse']) {
    assert.ok(html.includes(label));
  }
  assert.match(client, /function showTrainerStep/);
  assert.match(client, /trainerWorkflowStep = step/);
  assert.match(client, /aria-current/, 'progress marks active step');
});

test('swimmer and video gates protect private data', () => {
  assert.match(client, /step > 1 && !activeSwimmerRef/);
  assert.match(client, /step > 2 && !videoId/);
  assert.match(html, /id="swimmerStatusLine"/);
  assert.match(html, /id="saveSuccessActions"/);
});

test('history step can open comparison for selected swimmer', () => {
  assert.match(client, /function ensureComparisonUI/);
  assert.match(client, /FØR og EFTER|Sammenlign gemte analyser/);
  assert.match(client, /beforeRef === afterRef/);
  assert.match(client, /a\.swimmerRef === selected/);
});

test('legacy comparison markup cannot shadow the server comparison module', () => {
  assert.match(html, /id="legacyAnalysisCompare"/);
  assert.match(client, /panel\.id = 'trainerAnalysisCompare'/);
  assert.match(client, /panel\.refreshComparisonOptions = refreshOptions/);
  assert.match(client, /ensureComparisonUI\(\);\s*comparison\.refreshComparisonOptions\(\)/);
  assert.match(client, /'trainerAnalysisCompare',\s*'legacyAnalysisCompare'/);
  assert.match(client, /Fortsæt til gem analyse/);
  assert.match(client, /completedTrainerSteps\.add\(4\);\s*showTrainerStep\(5\)/);
});

test('trainer workflow restores only authorized swimmer and video selections', () => {
  assert.match(client, /localStorage\.setItem\(trainerWorkflowStorageKey\(\)/);
  assert.match(client, /localStorage\.getItem\(trainerWorkflowStorageKey\(\)/);
  assert.match(client, /swimmers\.find\(item => item\.ref === workflowState\.swimmerRef\)/);
  assert.match(client, /archiveVideos\.find\(video =>\s*video\.ref === workflowState\.videoRef\s*&& video\.swimmerRef === activeSwimmerRef/);
  assert.match(client, /if \(selectedVideo && activeSwimmerRef\)/);
  assert.match(client, /await openArchiveVideo\(false\);\s*showTrainerStep\(workflowState\.step, false\)/);
  assert.match(client, /renderArchive\(\);\s*renderSaved\(\)/);
});

test('existing video selection opens the player and enters analysis step', () => {
  assert.match(client, /\$\('openAnalysisVideo'\)\?\.addEventListener\('click'/);
  assert.match(client, /\$\('archive'\)\.dispatchEvent\(new Event\('change'\)\)/);
  assert.match(client, /video\.src = '\/api\/videos\/' \+ encodeURIComponent\(id\) \+ '\/file'/);
  assert.match(client, /showTrainerStep\(3, pushHistory\)/);
  assert.match(client, /localStorage.*videoRef|videoRef: videoId/);
  assert.match(html, /id="playPause"/);
  assert.match(html, /id="videoScrub"/);
  assert.match(html, /data-speed="0\.25"/);
});

test('step navigation preserves unsaved work and browser history', () => {
  assert.match(client, /beforeunload/);
  assert.match(client, /pushState/);
  assert.match(client, /popstate/);
  assert.match(client, /window\.asHasUnsavedWork/);
  assert.match(client, /confirm\('Der er analysearbejde/);
});

test('server-confirmed save reset and failure preservation are implemented', () => {
  assert.match(html, /id="saveFinalAnalysis">Gem analyse/);
  assert.match(client, /Ingen bekræftelse fra serveren/);
  assert.match(client, /window\.asResetAfterSave\?\.\(\)/);
  assert.match(client, /Alle felter, markeringer og stilbilleder er bevaret/);
});

test('swimmers and pending trainers cannot enter trainer workflow', () => {
  assert.match(client, /me\.role !== 'trainer' \|\| !me\.approved/);
  assert.match(client, /me\.role === 'swimmer'/);
  assert.match(client, /me\.role === 'trainer' && !me\.approved/);
});

test('JavaScript is wrapped in script elements and playback is wired safely', () => {
  assert.match(html, /<script>\s*window\.addEventListener\('DOMContentLoaded'/);
  assert.match(html, /vid\.addEventListener\('click'/);
  assert.match(html, /vid\.play\(\)\.catch/);
  assert.match(html, /scrub\.addEventListener\('input'/);
});

test('multi-frame, overall comment and comparison data are persisted', () => {
  assert.match(html, /Tilføj stilbillede til analyse/);
  assert.match(html, /Samlet trænerkommentar/);
  assert.match(client, /Tilføj sammenligning til analyse/);
  assert.match(client, /window\.asCurrentComparisons/);
  assert.match(server, /overallComment/);
  assert.match(server, /a\.frames =/);
  assert.match(server, /a\.comparisons =/);
  assert.match(server, /Idempotency-Key|idempotencyKey/);
});

test('camera recording uses MediaRecorder and falls back clearly', () => {
  assert.match(html, /id="cameraPreview"/);
  assert.match(client, /navigator\.mediaDevices\?\.getUserMedia/);
  assert.match(client, /new MediaRecorder/);
  assert.match(client, /cameraRecordedFile/);
  assert.match(client, /understøttes ikke/);
});
