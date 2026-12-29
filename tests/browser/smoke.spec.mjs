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

test('trainer navigation, swimmer selection, video controls and analysis save', async ({page, request}) => {
  const suffix = Date.now().toString(36).slice(-8);
  const trainerUsername = 'qa_browser_trainer';
  const trainerPassword = 'qa-browser-trainer-123';
  const registerTrainer = await api(request, '/api/register', 'POST', {
    first: 'QaTræner', initial: 'T', username: trainerUsername, password: trainerPassword, role: 'trainer', team: 'AS1'
  });
  expect([201, 409]).toContain(registerTrainer.response.status());
  if (registerTrainer.response.status() === 201) {
    const bootstrap = await request.post('/api/bootstrap/approve-first-trainer/' + registerTrainer.data.profile.ref, {
      headers: {'x-bootstrap-token': 'qa-fiktiv-bootstrap-token'}
    });
    expect([200, 409]).toContain(bootstrap.status());
  }
  const trainerLogin = await api(request, '/api/login', 'POST', {
    username: trainerUsername, password: trainerPassword
  });
  expect(trainerLogin.response.ok()).toBeTruthy();
  expect(trainerLogin.data.user.approved).toBe(true);

  const registerSwimmer = await api(request, '/api/register', 'POST', {
    first: 'QaEmma', initial: 'T', username: `qa_sw_${suffix}`, password: 'qa-browser-swimmer-123', role: 'swimmer', team: 'AS1'
  });
  expect(registerSwimmer.response.ok()).toBeTruthy();

  await page.goto('/portal');
  await page.locator('#login input[name="username"]').fill(trainerUsername);
  await page.locator('#login input[name="password"]').fill(trainerPassword);
  await page.locator('#loginSubmit').click();
  await page.waitForURL('**/app');

  await expect(page.locator('#trainerProgress')).toBeVisible();
  await expect(page.locator('#trainerProgress button')).toHaveText([
    '1 Vælg svømmer',
    '2 Vælg eller upload video',
    '3 Svømmedata',
    '4 Stilbilleder',
    '5 Sammenligning',
    '6 Afslut analyse'
  ]);

  await page.locator('#person').selectOption(registerSwimmer.data.profile.ref);
  await page.locator('#chooseSwimmer').click();
  await expect(page.locator('#videoChoiceSection')).toBeVisible();

  const videoPath = path.resolve('trainer-test/testvideoer/01_vandret_med_lyd.mp4');
  expect(fs.statSync(videoPath).size).toBeGreaterThan(100);
  await page.locator('#file').setInputFiles(videoPath);
  await page.locator('#videoTitle').fill('QA syntetisk bevægelsesvideo');
  await page.locator('#uploadVideo').click();
  await expect(page.locator('#videoSection')).toBeVisible();
  await expect(page.locator('#trainerProgress [data-step="3"]')).toHaveAttribute('aria-current', 'step');
  await expect(page.locator('#measureSection')).toBeVisible();
  await expect(page.locator('#drawSection')).toBeHidden();
  await expect(page.locator('#freeze')).toBeHidden();
  await page.locator('#playPause').click();
  await expect(page.locator('#video')).toBeVisible();
  await page.locator('#videoScrub').evaluate((element) => {
    element.value = '100';
    element.dispatchEvent(new Event('input', {bubbles: true}));
  });
  await page.locator('#rotateRight').click();
  await expect(page.locator('#rotationInfo')).toContainText('90');
  await page.locator('#rotateReset').click();

  await page.locator('#advanced').click();
  await page.locator('#tap').click();
  await page.locator('#trainerFloatingNavNext').click();
  await expect(page.locator('#trainerProgress [data-step="4"]')).toHaveAttribute('aria-current', 'step');
  await expect(page.locator('#drawSection')).toBeVisible();
  await expect(page.locator('#measureSection')).toBeHidden();
  await expect.poll(() => page.locator('#video').evaluate(video => video.readyState)).toBeGreaterThan(0);
  await expect.poll(() => page.locator('#video').evaluate(video => video.videoWidth)).toBeGreaterThan(0);
  await expect.poll(() => page.locator('#video').evaluate(video => Number.isFinite(video.duration))).toBeTruthy();
  await page.locator('#freeze').click();
  await page.locator('#comment').fill('QA individuel kommentar');
  await page.locator('#save').click();
  await expect(page.locator('#frameList')).toContainText(/stilbillede|kommentar/i);

  await page.locator('#trainerFloatingNavNext').click();
  await expect(page.locator('#trainerProgress [data-step="5"]')).toHaveAttribute('aria-current', 'step');
  await page.locator('#trainerFloatingNavNext').click();
  await expect(page.locator('#trainerProgress [data-step="6"]')).toHaveAttribute('aria-current', 'step');
  await page.locator('#overallComment').fill('QA samlet trænerkommentar');
  await page.locator('#saveFinalAnalysis').click();
  await expect(page.locator('#saveFinalStatus')).toContainText('Analyse gemt på serveren');
});

test('swimmer dashboard exposes five personal sections', async ({page, request}) => {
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
  await expect(page.locator('.swimmer-navigation')).toContainText('Min udvikling');
  await expect(page.locator('.swimmer-navigation')).toContainText('Min profil');
  await expect(page.locator('#uploadSection')).toBeVisible();

  await page.locator('#swimmerProfileTab').click();
  await expect(page.locator('#swimmerProfilePanel')).toBeVisible();
  await expect(page.locator('#swimmerProfilePanel')).toContainText('QaMaria');
  await expect(page.locator('#swimmerProfilePanel')).toContainText('AS4');
  await page.locator('#swimmerAnalysesTab').click();
  await expect(page.locator('#swimmerAnalysesPanel')).toBeVisible();
  await expect(page.locator('#swimmerUploadPanel')).toBeHidden();
  await page.locator('#swimmerVideosTab').click();
  await expect(page.locator('#swimmerVideosPanel')).toBeVisible();

  await page.locator('#logout').click();
  await expect(page).toHaveURL(/\/portal/);
});
