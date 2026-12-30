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
  assert.ok(account < upload && upload < choice && choice < video);
  assert.ok(video < measure && measure < draw);
  assert.ok(draw < html.indexOf('5. Sammenligning'));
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
    'Tag stilbillede',
    'Tegn', 'Svømmedata', 'Gem analyse i demo', 'Sammenlign',
    'Permanent lagring'
  ]) {
    assert.ok(html.includes(feature) || client.includes(feature) || fs.readFileSync(path.resolve('server/finalize.mjs'), 'utf8').includes(feature));
  }
});

test('approved trainer has six-step workflow and one active step', () => {
  assert.match(html, /id="trainerProgress"/);
  for (const label of [
    'Vælg svømmer',
    'Vælg eller upload video',
    'Svømmedata',
    'Stilbilleder',
    'Sammenligning',
    'Afslut analyse'
  ]) {
    assert.ok(html.includes(label));
  }
  assert.equal((html.match(/data-step="/g) || []).length, 6);
  assert.match(client, /function showTrainerStep/);
  assert.match(client, /trainerWorkflowStep = step/);
  assert.match(client, /if \(step === 6\)/);
  assert.match(client, /aria-current/, 'progress marks active step');
});

test('swimmer and video gates protect private data', () => {
  assert.match(client, /step > 1 && !activeSwimmerRef/);
  assert.match(client, /step > 2 && !videoId/);
  assert.match(html, /id="swimmerStatusLine"/);
});

test('post-release UX cleanup preserves headings and moves supporting sections', () => {
  assert.match(server, /route === '\/'[\s\S]*?Location: '\/portal'/);
  assert.match(html, /<h2>Svømmedata<\/h2>/);
  assert.match(html, /<h2>Stilbilleder<\/h2>/);
  assert.doesNotMatch(html, /<h2>3\. Svømmedata<\/h2>/);
  assert.doesNotMatch(html, /<h2>4\. Stilbilleder<\/h2>/);
  assert.ok(html.indexOf('id="testStatusSection"') > html.indexOf('id="videoChoiceSection"'));
  assert.match(client, /testStatusSection'\)\.hidden = step !== 2/);
  assert.match(client, /videoSection\.append\(rotationIntervals\)/);
  assert.match(client, /videoSection\.append\(rotationInfo\)/);
});

test('history step can open comparison for selected swimmer', () => {
  assert.match(client, /function ensureComparisonUI/);
  assert.match(client, /Sammenligning af stilbilleder/);
  assert.match(client, /beforeRef === afterRef/);
  assert.match(client, /analysis\.swimmerRef === activeSwimmerRef/);
});

test('legacy comparison markup cannot shadow the server comparison module', () => {
  assert.match(html, /id="legacyAnalysisCompare"/);
  assert.match(client, /panel\.id = 'trainerAnalysisCompare'/);
  assert.match(client, /panel\.refreshComparisonOptions = refreshOptions/);
  assert.match(client, /ensureComparisonUI\(\);\s*comparison\.refreshComparisonOptions\(\)/);
  assert.match(client, /'trainerAnalysisCompare',\s*'legacyAnalysisCompare'/);
  assert.match(client, /Fortsæt til gem analyse/);
  assert.match(client, /completedTrainerSteps\.add\(5\);\s*showTrainerStep\(6\)/);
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
  assert.match(html, /id="saveFinalAnalysis">Gem og afslut analyse/);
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
  assert.match(html, /Samlet trænerbemærkning/);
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
  assert.match(client, /cameraStream\?\.getTracks\(\)\.forEach\(track => track\.stop\(\)\)/);
  assert.match(client, /understøttes ikke/);
});

test('comparison modes support current and previous frames', () => {
  assert.match(client, /comparisonModeCurrent/);
  assert.match(client, /comparisonModePrevious/);
  assert.match(client, /beforeSelect\.id = 'compareBefore'/);
  assert.match(client, /afterSelect\.id = 'compareAfter'/);
  assert.doesNotMatch(client, /comparisonImage[12]Select/);
  assert.match(client, /Det samme stilbillede må ikke vælges på begge sider/);
});

test('comparison additions are editable removable and persist in payload', () => {
  assert.match(client, /comparisonAddedList/);
  assert.match(client, /Fjern sammenligning/);
  assert.match(client, /comment\.addEventListener\('change'/);
  assert.match(client, /comparisons: analysis\.comparisons/);
  assert.match(server, /comparisonKeys/);
});

test('comparison server validation rejects another swimmer and legacy modes remain compatible', () => {
  assert.match(server, /Comparisons must use a frame from another analysis for the same swimmer/);
  assert.match(server, /previous\.swimmerId !== swimmer\.id/);
  assert.match(server, /kind === 'frames'/);
  assert.match(server, /kind: comparison\.kind/);
});

test('saved comparison images and frame references reopen through server routes', () => {
  assert.match(server, /comparisons/);
  assert.match(server, /beforeImageFilename/);
  assert.match(server, /afterFrameRef/);
  assert.match(client, /\/comparisons\/\$\{comparisonIndex\}/);
});

test('individual frame comments and bold overall comment are displayed separately', () => {
  assert.match(client, /Trænerens kommentar:/);
  assert.match(client, /Samlet trænerkommentar:/);
  assert.match(client, /overallHeading\.style\.fontWeight = '700'/);
  assert.match(client, /frame\.comment/);
});

test('video choice headings and upload section are cleaned up', () => {
  assert.match(html, /<h2>Vælg eksisterende video<\/h2>/);
  assert.doesNotMatch(html, /<h3>Upload eller optag ny video<\/h3>/);
  assert.match(html, /<h2>Upload ny video<\/h2>/);
  assert.match(html, /Upload video/);
});

test('six-step phase visibility keeps one shared video player', () => {
  assert.match(client, /if \(step === 3\)[\s\S]*?\$\('videoSection'\)\.hidden = false/);
  assert.match(client, /if \(step === 4\)[\s\S]*?\$\('videoSection'\)\.hidden = false/);
  assert.match(client, /\$\('measureSection'\)\.hidden = true/);
  assert.match(client, /\$\('drawSection'\)\.hidden = true/);
  assert.match(client, /\$\('freeze'\)\.hidden = true/);
  assert.match(html, /<video id="video"/);
  assert.equal((html.match(/<video id="video"/g) || []).length, 1);
});

test('six-step transitions preserve work and use exact actions', () => {
  assert.match(html, /Gem og gå videre til stilbilleder/);
  assert.match(html, /Gem og gå videre til sammenligning/);
  assert.match(html, /Gennemse samlet analyse/);
  assert.match(html, /Samlet trænerbemærkning/);
  assert.match(html, /id="saveFinalAnalysis">Gem og afslut analyse/);
  assert.match(client, /showTrainerStep\(4\)/);
  assert.match(client, /showTrainerStep\(5\)/);
  assert.match(client, /showTrainerStep\(6\)/);
});

test('adding a still resets all image-specific feedback and drawing state', () => {
  assert.match(html, /\['comment','worksWell','improve','nextFocus'\]/);
  assert.match(html, /tool='line'/);
  assert.match(html, /base=null;marks=\[\]/);
});

test('trainer starts at swimmer step and swimmer selection enters step two', () => {
  assert.match(html, /id="trainerProgress"[\s\S]*data-step="1"[\s\S]*data-step="6"/);
  assert.match(client, /showTrainerStudio\(\)/);
  assert.match(client, /\$\('coachStudioButton'\)\?\.addEventListener/);
  assert.match(client, /activeSwimmerRef = \$\('person'\)\.value/);
  assert.match(client, /showTrainerStep\(2\)/);
});

test('approved trainer start screen exposes active Coach Studio and disabled AI Studio', () => {
  assert.match(html, /id="trainerStudioSelection"/);
  assert.match(html, /Coach Studio/);
  assert.match(html, /Præcis videoanalyse\. Fuld kontrol\./);
  assert.match(html, /AI Studio/);
  assert.match(html, /Intelligent analyseassistance\./);
  assert.match(html, /Coming soon/);
  assert.match(html, /id="aiStudioButton"[^>]*disabled[^>]*aria-disabled="true"/);
  assert.match(client, /showTrainerStudio/);
  assert.match(client, /\$\('coachStudioButton'\)\?\.addEventListener/);
});

test('video step identifies the active swimmer and offers switch swimmer', () => {
  assert.match(client, /Aktuel svømmer: \$\{currentSwimmerName\(\)\}/);
  assert.match(html, /id="statusSwitchSwimmer">Skift svømmer/);
  assert.match(client, /\$\('statusSwitchSwimmer'\)\?\.addEventListener/);
});

test('separate swim-data reset actions require confirmation', () => {
  assert.match(html, /id="resetTags">Nulstil tagregistreringer/);
  assert.match(html, /id="resetEvents">Nulstil løbshændelser/);
  assert.match(html, /id="resetAllData">Nulstil alle svømmedata/);
  assert.match(html, /Nulstil kun tagregistreringer og genberegn målingerne/);
  assert.match(html, /Nulstil start, breakout, vendinger og indslag/);
  assert.match(html, /Nulstil alle svømmedata i denne analysesarbejdstilstand/);
});

test('still capture creates independent frames and editing updates the existing frame', () => {
  assert.match(html, /Nyt stilbillede tilføjet/);
  assert.match(html, /editingFrameRef=frame\.ref/);
  assert.match(html, /const index=analyses\.findIndex/);
  assert.match(html, /analyses\[index\]=updated/);
  assert.match(html, /renderFrameList/);
});

test('comparison uses existing and previous sources and removes legacy dropdown labels', () => {
  assert.match(client, /Fra aktuel analyse/);
  assert.match(client, /Fra tidligere analyse/);
  assert.doesNotMatch(html, /Før – stilbillede|Efter stilbillede/);
  assert.match(client, /Det samme stilbillede må ikke vælges på begge sider/);
  assert.match(client, /individual frame|zoom|Vandret|Lodret/i);
});

test('floating navigation is fixed on desktop and bottom on mobile', () => {
  assert.match(html, /id="trainerFloatingNav"/);
  assert.match(html, /#trainerFloatingNav\{position:fixed/);
  assert.match(html, /@media\(max-width:700px\).*bottom:8px/);
  assert.match(client, /Gem og gå videre til stilbilleder/);
  assert.match(client, /Gem og gå videre til sammenligning/);
  assert.match(client, /Gennemse samlet analyse/);
  assert.match(client, /Gem og afslut analyse/);
});

test('successful final save resets workspace and returns to swimmer step', () => {
  assert.match(client, /Ingen bekræftelse fra serveren/);
  assert.match(client, /Alle felter, markeringer og stilbilleder er bevaret/);
  assert.match(client, /window\.asResetAfterSave\?\.\(\)/);
  assert.match(client, /showTrainerStep\(1\)/);
});

test('SWIM QA targets development and main branches', () => {
  assert.match(fs.readFileSync(path.resolve('.github/workflows/node-tests.yml'), 'utf8'), /Develop-1\.0-BETA/);
  assert.match(fs.readFileSync(path.resolve('.github/workflows/node-tests.yml'), 'utf8'), /- main/);
  assert.match(fs.readFileSync(path.resolve('.github/workflows/swim-qa-manual.yml'), 'utf8'), /default: Develop-1\.0-BETA/);
});
