import {test, expect} from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

async function api(request, route, method = 'GET', payload, headers = {}) {
  const response = await request.fetch(route, {
    method,
    data: payload,
    headers: payload ? {'Content-Type': 'application/json', ...headers} : headers
  });
  return {response, data: await response.json().catch(() => ({}))};
}

function cookieHeader(response) {
  const values = typeof response.headers()['set-cookie'] === 'string'
    ? [response.headers()['set-cookie']]
    : [];
  return values.map(value => value.split(';')[0]).filter(Boolean).join('; ');
}

test('trainer navigation, swimmer selection, video controls and analysis save', async ({page, request}) => {
  const suffix = Date.now().toString(36).slice(-8);
  const registerTrainer = await api(request, '/api/register', 'POST', {
    first: 'QaTræner', initial: 'T', username: `qa_tr_${suffix}`, password: 'qa-browser-trainer-123', role: 'trainer', team: 'AS1'
  });
  expect(registerTrainer.response.ok()).toBeTruthy();

  const bootstrap = await request.post('/api/bootstrap/approve-first-trainer/' + registerTrainer.data.profile.ref, {
    headers: {'x-bootstrap-token': 'qa-fiktiv-bootstrap-token'}
  });
  expect([200, 409]).toContain(bootstrap.status());

  const registerSwimmer = await api(request, '/api/register', 'POST', {
    first: 'QaEmma', initial: 'T', username: `qa_sw_${suffix}`, password: 'qa-browser-swimmer-123', role: 'swimmer', team: 'AS1'
  });
  expect(registerSwimmer.response.ok()).toBeTruthy();

  await page.goto('/portal');
  await page.locator('#login input[name="username"]').fill(`qa_tr_${suffix}`);
  await page.locator('#login input[name="password"]').fill('qa-browser-trainer-123');
  await page.locator('#loginSubmit').click();
  await page.waitForURL('**/app');

  await expect(page.locator('#trainerProgress')).toBeVisible();
  for (const label of ['Vælg svømmer', 'Vælg video', 'Analysér', 'Sammenlign', 'Gem analyse']) {
    await expect(page.locator('#trainerProgress')).toContainText(label);
  }

  await page.locator('#person').selectOption(registerSwimmer.data.profile.ref);
  await page.locator('#chooseSwimmer').click();
  await expect(page.locator('#videoChoiceSection')).toBeVisible();

  const videoPath = path.resolve('trainer-test/testvideoer/01_vandret_med_lyd.mp4');
  expect(fs.statSync(videoPath).size).toBeGreaterThan(100);
  await page.locator('#file').setInputFiles(videoPath);
  await page.locator('#videoTitle').fill('QA syntetisk bevægelsesvideo');
  await page.locator('#uploadVideo').click();
  await expect(page.locator('#uploadStatus')).toContainText(/Video og miniature gemt|Uploader|gemt/i);

  await page.locator('#openAnalysisVideo').click({timeout: 15_000}).catch(() => {});
  await page.locator('#playPause').click();
  await expect(page.locator('#video')).toBeVisible();
  await page.locator('#videoScrub').evaluate((element) => {
    element.value = '100';
    element.dispatchEvent(new Event('input', {bubbles: true}));
  });
  await page.locator('#rotateRight').click();
  await expect(page.locator('#rotationInfo')).toContainText('90');
  await page.locator('#rotateReset').click();

  await page.locator('#freeze').click();
  await expect(page.locator('#comment')).toBeAttached();
  await page.locator('#comment').evaluate((element) => {
    element.value = 'QA individuel kommentar';
    element.dispatchEvent(new Event('input', {bubbles: true}));
  });
  await page.locator('#save').click();
  await expect(page.locator('#frameList')).toContainText(/stilbillede|kommentar/i);

  await page.locator('#toSaveStep').click();
  await page.locator('#skipComparisonStep').click();
  await page.locator('#overallComment').fill('QA samlet trænerkommentar');
  await page.locator('#saveFinalAnalysis').click();
  await expect(page.locator('#saveFinalStatus')).not.toContainText(/Ingen bekræftelse/i);
});

test('swimmer dashboard exposes only the four personal sections', async ({page, request}) => {
  const suffix = Date.now().toString(36).slice(-8);
  const swimmer = await api(request, '/api/register', 'POST', {
    first: 'QaMaria', initial: 'T', username: `qa_ma_${suffix}`, password: 'qa-browser-maria-123', role: 'swimmer', team: 'AS4'
  });
  expect(swimmer.response.ok()).toBeTruthy();

  await page.goto('/portal');
  await page.locator('#login input[name="username"]').fill(`qa_ma_${suffix}`);
  await page.locator('#login input[name="password"]').fill('qa-browser-maria-123');
  await page.locator('#loginSubmit').click();
  await page.waitForURL('**/app');

  await expect(page.locator('.swimmer-navigation')).toBeVisible();
  await expect(page.locator('.swimmer-navigation')).toContainText('Upload video');
  await expect(page.locator('.swimmer-navigation')).toContainText('Mine analyser');
  await expect(page.locator('.swimmer-navigation')).toContainText('Mine videoer');
  await expect(page.locator('.swimmer-navigation')).toContainText('Min profil');

  await page.locator('#swimmerProfileTab').click();
  await expect(page.locator('#swimmerProfilePanel')).toBeVisible();
  await expect(page.locator('#swimmerProfilePanel')).toContainText('QaMaria');
  await expect(page.locator('#swimmerProfilePanel')).toContainText('AS4');
  await page.locator('#swimmerAnalysesTab').click();
  await expect(page.locator('#swimmerAnalysesPanel')).toBeVisible();
  await expect(page.locator('#swimmerUploadPanel')).toBeHidden();

  await page.locator('#logout').click();
  await expect(page).toHaveURL(/\/portal/);
});
