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

async function capture(page, testInfo, name) {
  if (name.startsWith('pr42-')) {
    fs.mkdirSync('test-results/pr42', {recursive: true});
    await page.screenshot({path: `test-results/pr42/${name}`, fullPage: true});
  }
  await testInfo.attach(name, {
    body: await page.screenshot({fullPage: true}),
    contentType: 'image/png'
  });
}

test('portal uses the club brand and only shows trainer invitation for trainers', async ({page}) => {
  await page.goto('/portal');
  await expect(page.locator('.sa-topbar')).toContainText('SWIM ANALYTICS');
  await expect(page.locator('.sa-topbar img')).toHaveAttribute('src', '/aalborg-svoemmeklub-logo.jpg');
  await expect(page.locator('#trainerInviteLabel')).toBeHidden();
  await page.locator('#register select[name="role"]').selectOption('trainer');
  await expect(page.locator('#trainerInviteLabel')).toBeVisible();
  await page.locator('#register select[name="role"]').selectOption('swimmer');
  await expect(page.locator('#trainerInviteLabel')).toBeHidden();
});

test('trainer workflow saves an analysis and swimmers see correct analysis statuses', async ({page, request}, testInfo) => {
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

  await expect(page.locator('#trainerStudioSelection')).toBeVisible();
  await expect(page.locator('#coachStudioButton')).toBeVisible();
  await expect(page.locator('#aiStudioButton')).toBeDisabled();
  await expect(page.locator('#aiStudioButton')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('#trainerStudioSelection')).toContainText('Coming soon');
  await capture(page, testInfo, 'trainer-studio-selection-desktop.png');
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({width, height: width <= 375 ? 812 : 900});
    await expect(page.locator('#trainerStudioSelection')).toBeVisible();
    await expect(page.locator('#aiStudioButton')).toBeDisabled();
    const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(fits, `trainer studio selection overflows at ${width}px`).toBeTruthy();
    if (width === 320) await capture(page, testInfo, 'trainer-studio-selection-mobile.png');
  }
  await page.locator('#coachStudioButton').click();
  await expect(page.locator('#trainerProgress')).toBeVisible();
  await capture(page, testInfo, 'trainer-dashboard.png');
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
  const mobileQaMetrics = {portrait: [], landscape: []};
  for (const viewport of [
    {width: 375, height: 812, name: 'pr42-mobile-portrait-375x812.png'},
    {width: 390, height: 844, name: 'pr42-mobile-portrait-390x844.png'},
    {width: 430, height: 932, name: 'pr42-mobile-portrait-430x932.png'}
  ]) {
    await page.setViewportSize({width: viewport.width, height: viewport.height});
    await page.waitForTimeout(100);
    await expect(page.locator('#videoSection')).toBeVisible();
    const portraitMetrics = await page.evaluate(() => {
      const video = document.querySelector('#video');
      const rect = video.getBoundingClientRect();
      return {
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        videoWidth: Math.round(rect.width),
        videoHeight: Math.round(rect.height),
        registrationButtons: Array.from(document.querySelectorAll('#tap')).filter(node => {
          const r = node.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        }).length,
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth
      };
    });
    expect(portraitMetrics.horizontalOverflow).toBeFalsy();
    expect(portraitMetrics.videoWidth).toBeGreaterThan(0);
    expect(portraitMetrics.videoHeight).toBeGreaterThan(0);
    mobileQaMetrics.portrait.push(portraitMetrics);
    await capture(page, testInfo, viewport.name);
  }
  await page.setViewportSize({width: 1440, height: 900});
  await page.locator('#openImmersivePlayer').click();
  await expect(page.locator('#immersivePlayer')).toBeVisible();
  await expect(page.locator('#immersiveRegistration')).toBeVisible();
  await expect(page.locator('#immersiveRegistration button')).toHaveText([
    'Registrér tag',
    'Start',
    'Breakout',
    'Vending',
    'Indslag'
  ]);
  await expect(page.locator('#immersiveRegistration #immersiveTap')).toHaveText('Registrér tag');
  await expect(page.locator('#immersiveDataCompact')).toBeVisible();
  await expect(page.locator('#immersiveDetailsToggle')).toHaveText('Vis detaljerede målinger');
  await expect(page.locator('#immersiveDetails')).toBeHidden();
  await expect(page.locator('#immersiveDetailsToggle')).toHaveCSS('background-color', 'rgb(22, 59, 99)');
  await expect(page.locator('#immersiveDetailsToggle')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(page.locator('#immersivePlay')).toHaveCSS('width', '48px');
  await expect(page.locator('#immersivePlay')).toHaveCSS('height', '48px');
  await expect(page.locator('#immersivePlay')).toHaveCSS('border-radius', '50%');
  await expect(page.locator('#immersivePlay')).toHaveAttribute('aria-label', 'Afspil video');
  await page.locator('#immersiveDetailsToggle').click();
  await expect(page.locator('#immersiveDetailsToggle')).toHaveText('Skjul detaljerede målinger');
  await expect(page.locator('#immersiveDetails')).toBeVisible();
  await expect(page.locator('#cycles')).toBeVisible();
  await expect(page.locator('#distance')).toBeVisible();
  await capture(page, testInfo, 'pr42-desktop-1440-details.png');
  await page.locator('#immersiveDetailsToggle').click();
  await expect(page.locator('#immersiveDetails')).toBeHidden();
  for (const viewport of [
    {width: 1280, height: 800, name: 'pr42-desktop-1280.png'},
    {width: 1440, height: 900, name: 'pr42-desktop-1440.png'},
    {width: 1920, height: 1080, name: 'pr42-desktop-1920.png'}
  ]) {
    await page.setViewportSize({width: viewport.width, height: viewport.height});
    await expect(page.locator('#immersivePlayer')).toBeVisible();
    await page.waitForTimeout(100);
    const desktopMetrics = await page.evaluate(() => {
      const layout = document.querySelector('#immersivePlayerLayout').getBoundingClientRect();
      const videoStage = document.querySelector('#videoStage').getBoundingClientRect();
      const side = document.querySelector('#immersiveSide').getBoundingClientRect();
      const topbar = document.querySelector('.immersive-topbar').getBoundingClientRect();
      const controls = document.querySelector('.immersive-controls').getBoundingClientRect();
      const video = document.querySelector('#video');
      const layoutStyle = getComputedStyle(document.querySelector('#immersivePlayerLayout'));
      const stage = document.querySelector('.immersive-stage-column').getBoundingClientRect();
      const stageMount = document.querySelector('#immersiveStageMount').getBoundingClientRect();
      const videoSection = document.querySelector('#videoSection').getBoundingClientRect();
      const stageMountHeight = document.querySelector('#immersiveStageMount').getBoundingClientRect().height;
      const stageColumnHeight = document.querySelector('.immersive-stage-column').getBoundingClientRect().height;
      const stageStyle = getComputedStyle(document.querySelector('#videoStage'));
      return {
        layoutWidth: Math.round(layout.width),
        layoutGrid: layoutStyle.gridTemplateColumns,
        layoutPadding: layoutStyle.padding,
        stageWidth: Math.round(stage.width),
        stageMountWidth: Math.round(stageMount.width),
        stageMountHeight: Math.round(stageMountHeight),
        stageColumnHeight: Math.round(stageColumnHeight),
        stageStyleWidth: stageStyle.width,
        stageStyleHeight: stageStyle.height,
        stageStyleAspectRatio: stageStyle.aspectRatio,
        videoSectionWidth: Math.round(videoSection.width),
        videoWidth: Math.round(videoStage.width),
        videoHeight: Math.round(videoStage.height),
        sideWidth: Math.round(side.width),
        topbarHeight: Math.round(topbar.height),
        controlsHeight: Math.round(controls.height),
        intrinsicWidth: video.videoWidth,
        intrinsicHeight: video.videoHeight,
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth
      };
    });
    expect(desktopMetrics.sideWidth).toBeGreaterThanOrEqual(260);
    expect(desktopMetrics.sideWidth).toBeLessThanOrEqual(360);
    expect(desktopMetrics.topbarHeight).toBeGreaterThanOrEqual(48);
    expect(desktopMetrics.topbarHeight).toBeLessThanOrEqual(56);
    expect(desktopMetrics.controlsHeight).toBeGreaterThanOrEqual(52);
    expect(desktopMetrics.horizontalOverflow).toBeFalsy();
    if (viewport.width === 1440) expect(desktopMetrics.videoWidth).toBeGreaterThanOrEqual(900);
    await capture(page, testInfo, viewport.name);
  }
  await page.setViewportSize({width: 1180, height: 820});
  await capture(page, testInfo, 'pr42-ipad-landscape.png');
  await page.setViewportSize({width: 390, height: 844});
  await capture(page, testInfo, 'pr42-mobile-portrait-immersive.png');
  for (const viewport of [
    {width: 812, height: 375, name: 'pr42-mobile-landscape-812x375.png'},
    {width: 844, height: 390, name: 'pr42-mobile-landscape-844x390.png'},
    {width: 932, height: 430, name: 'pr42-mobile-landscape-932x430.png'}
  ]) {
    await page.setViewportSize({width: viewport.width, height: viewport.height});
    await page.waitForTimeout(150);
    await expect(page.locator('#immersivePlayer')).toBeVisible();
    await expect(page.locator('#immersiveRegistration')).toBeVisible();
    await expect(page.locator('#immersiveRegistration button')).toHaveCount(5);
    await expect(page.locator('#immersiveRegistration #immersiveTap')).toHaveText('Registrér tag');
    await expect(page.locator('#immersiveTap')).toHaveCSS('background-color', 'rgb(200, 16, 46)');
    const landscapeMetrics = await page.evaluate(() => {
      const videoStage = document.querySelector('#videoStage').getBoundingClientRect();
      const registration = Array.from(document.querySelectorAll('.immersive-registration button'))
        .filter(node => {
          const rect = node.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        });
      const primaryControls = Array.from(document.querySelectorAll('.immersive-controls button'))
        .filter(node => {
          const rect = node.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        });
      return {
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        videoWidth: Math.round(videoStage.width),
        videoHeight: Math.round(videoStage.height),
        visibleRegistrationButtons: registration.length,
        visiblePrimaryControls: primaryControls.length,
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
        thumbsHidden: document.querySelector('#immersiveThumbs').classList.contains('open') === false
      };
    });
    expect(landscapeMetrics.visibleRegistrationButtons).toBe(5);
    expect(landscapeMetrics.horizontalOverflow).toBeFalsy();
    expect(landscapeMetrics.videoWidth).toBeGreaterThan(0);
    mobileQaMetrics.landscape.push(landscapeMetrics);
    await capture(page, testInfo, viewport.name);
  }
  fs.mkdirSync('test-results/pr42', {recursive: true});
  fs.writeFileSync('test-results/pr42/mobile-qa-metrics.json', JSON.stringify(mobileQaMetrics, null, 2));
  for (let index = 0; index < 3; index++) {
    await page.locator('#freeze').evaluate(button => button.click());
  }
  await expect(page.locator('#frameList article')).toHaveCount(3);
  await page.setViewportSize({width: 844, height: 390});
  await page.waitForTimeout(150);
  await page.locator('#immersiveThumbsToggle').click();
  await expect(page.locator('#immersiveThumbsToggle')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#immersiveThumbsToggle')).toContainText('Stilbilleder (3)');
  await expect(page.locator('#immersiveThumbs')).toHaveClass(/open/);
  await capture(page, testInfo, 'pr42-mobile-landscape-844x390-thumbnails-open-3.png');
  await page.locator('#immersiveThumbsToggle').click();
  await expect(page.locator('#immersiveThumbsToggle')).toHaveAttribute('aria-expanded', 'false');
  await capture(page, testInfo, 'pr42-mobile-landscape-844x390-thumbnails-hidden.png');
  await page.locator('#immersiveClose').click();
  await expect(page.locator('#playPause')).toHaveCSS('background-color', 'rgb(0, 80, 136)');
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await page.setViewportSize({width: 1440, height: 900});
  await page.locator('#playPause').click();
  await expect(page.locator('#video')).toBeVisible();
  await page.locator('#videoScrub').evaluate((element) => {
    element.value = '100';
    element.dispatchEvent(new Event('input', {bubbles: true}));
  });
  await page.locator('#rotateRight').click();
  await expect(page.locator('#rotationInfo')).toContainText('90');
  await page.locator('#rotateReset').click();
  await capture(page, testInfo, 'trainer-video-analysis.png');

  await expect(page.locator('#advancedMeasures')).toBeVisible();
  await page.locator('#tap').click();
  await page.locator('#trainerFloatingNavNext').click();
  await expect(page.locator('#trainerProgress [data-step="4"]')).toHaveAttribute('aria-current', 'step');
  await expect(page.locator('#drawSection')).toBeVisible();
  await expect(page.locator('#measureSection')).toBeHidden();
  await expect.poll(() => page.locator('#video').evaluate(video => video.readyState)).toBeGreaterThan(0);
  await expect.poll(() => page.locator('#video').evaluate(video => video.videoWidth)).toBeGreaterThan(0);
  await expect.poll(() => page.locator('#video').evaluate(video => Number.isFinite(video.duration))).toBeTruthy();
  await page.locator('#freeze').click();
  await page.locator('#video').evaluate(async video => {
    const target = Math.min(video.duration, Math.max(video.currentTime + 0.15, video.duration * 0.75));
    if (target <= video.currentTime) throw new Error('The test clip is too short for a second still.');
    video.currentTime = target;
    await new Promise(resolve => video.addEventListener('seeked', resolve, {once: true}));
  });
  await page.locator('#freeze').click();
  await expect(page.locator('#frameList article')).toHaveCount(5);
  await capture(page, testInfo, 'trainer-still-images.png');
  await page.locator('#comment').fill('QA individuel kommentar');
  await page.locator('#save').click();
  await expect(page.locator('#frameList')).toContainText(/stilbillede|kommentar/i);

  await page.locator('#trainerFloatingNavNext').click();
  await expect(page.locator('#trainerProgress [data-step="5"]')).toHaveAttribute('aria-current', 'step');
  await expect(page.locator('#legacyAnalysisCompare')).toBeHidden();
  await expect(page.locator('#compareBefore option')).toHaveCount(6);
  await expect(page.locator('#compareAfter option')).toHaveCount(6);
  await page.locator('#compareBefore').selectOption('current:0');
  await page.locator('#compareAfter').selectOption('current:1');
  await expect(page.locator('#compareResult .compare-images')).toBeVisible();
  await capture(page, testInfo, 'trainer-comparison.png');
  await page.locator('#trainerFloatingNavNext').click();
  await expect(page.locator('#trainerProgress [data-step="6"]')).toHaveAttribute('aria-current', 'step');
  await page.locator('#overallComment').fill('QA samlet trænerkommentar');
  await page.locator('#saveFinalAnalysis').click();
  await expect(page.locator('#saveFinalStatus')).toContainText('Analyse gemt på serveren');
  await capture(page, testInfo, 'trainer-analysis-saved.png');

  await page.locator('#logout').click();
  await page.waitForURL('**/portal');
  await page.locator('#login input[name="username"]').fill(`qa_sw_${suffix}`);
  await page.locator('#login input[name="password"]').fill('qa-browser-swimmer-123');
  await page.locator('#loginSubmit').click();
  await page.waitForURL('**/app');
  await page.locator('#swimmerAnalysesTab').click();
  const analysisCard = page.locator('#savedAnalyses .analysis-card').first();
  await expect(analysisCard).toContainText('Status: NY');
  const analysisRef = await analysisCard.getAttribute('data-analysis-ref');
  await analysisCard.getByRole('button', {name: 'Åbn analyse'}).click();
  await expect(page.locator('#savedAnalyses .analysis-detail')).toContainText('Status: Set');
  await capture(page, testInfo, 'swimmer-feedback-read.png');
  const archivedStatus = await page.evaluate(async ref => {
    const match = /(?:^|;\s*)as_csrf=([^;]+)/.exec(document.cookie);
    if (!match) throw new Error('Missing CSRF cookie');
    const response = await fetch('/api/analyses/' + encodeURIComponent(ref) + '/archive', {
      method: 'POST',
      headers: {'X-CSRF-Token': decodeURIComponent(match[1])}
    });
    return {status: response.status, body: await response.json()};
  }, analysisRef);
  expect(archivedStatus.status).toBe(200);
  expect(archivedStatus.body.analysis.status).toBe('Arkiveret');
  const analysesLoaded = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/analyses' && response.request().method() === 'GET'
  );
  await page.reload();
  const reloadedAnalyses = await (await analysesLoaded).json();
  expect(reloadedAnalyses.analyses).toHaveLength(1);
  expect(reloadedAnalyses.analyses.find(analysis => analysis.ref === analysisRef)?.status).toBe('Arkiveret');
  await page.locator('#swimmerAnalysesTab').click();
  const archivedCard = page.locator('#savedAnalyses .analysis-card').first();
  await expect(archivedCard).toContainText('Status: Arkiveret');
  await archivedCard.getByRole('button', {name: 'Åbn analyse'}).click();
  await expect(page.locator('#savedAnalyses .analysis-detail')).toContainText('Status: Arkiveret');
});

test('swimmer dashboard exposes a home page and five personal sections', async ({page, request}) => {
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
  await expect(page.locator('.swimmer-navigation')).toContainText('Forside');
  await expect(page.locator('.swimmer-navigation')).toContainText('Upload video');
  await expect(page.locator('.swimmer-navigation')).toContainText('Mine analyser');
  await expect(page.locator('.swimmer-navigation')).toContainText('Mine videoer');
  await expect(page.locator('.swimmer-navigation')).toContainText('Min udvikling');
  await expect(page.locator('.swimmer-navigation')).toContainText('Min profil');
  await expect(page.locator('#swimmerHomePanel')).toBeVisible();
  await expect(page.locator('#swimmerHomePanel')).toContainText('QaMaria T. · AS4');
  await expect(page.locator('.swimmer-home-cards')).toContainText('Mine videoer');
  await page.locator('#swimmerUploadTab').click();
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

test('portal and swimmer dashboard fit required screen widths', async ({page, request}, testInfo) => {
  const suffix = Date.now().toString(36).slice(-8);
  const swimmer = await api(request, '/api/register', 'POST', {
    first: 'QaWidth', initial: 'T', username: `qa_wd_${suffix}`, password: 'qa-browser-width-123', role: 'swimmer', team: 'AS1'
  });
  expect(swimmer.response.ok()).toBeTruthy();

  await page.goto('/portal');
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({width, height: 900});
    const portalFits = await page.evaluate(() => [...document.querySelectorAll('body *')].every(element => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return style.display === 'none' || style.visibility === 'hidden' || rect.width === 0 ||
        (rect.left >= -1 && rect.right <= window.innerWidth + 1);
    }));
    expect(portalFits, `portal overflows at ${width}px`).toBeTruthy();
    await capture(page, testInfo, `portal-${width}px.png`);
  }

  await page.locator('#login input[name="username"]').fill(`qa_wd_${suffix}`);
  await page.locator('#login input[name="password"]').fill('qa-browser-width-123');
  await page.locator('#loginSubmit').click();
  await page.waitForURL('**/app');
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({width, height: 900});
    const dashboardFits = await page.evaluate(() => [...document.querySelectorAll('body *')].every(element => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return style.display === 'none' || style.visibility === 'hidden' || rect.width === 0 ||
        (rect.left >= -1 && rect.right <= window.innerWidth + 1);
    }));
    expect(dashboardFits, `swimmer dashboard overflows at ${width}px`).toBeTruthy();
    await capture(page, testInfo, `dashboard-${width}px.png`);
  }
});
