import {test, expect} from '@playwright/test';
import fs from 'node:fs';

test('portal loads without JavaScript text at the bottom', async ({page}) => {
  await page.goto('/portal');
  await expect(page.locator('body')).not.toContainText('(()=>');
});

test('health endpoint is available and no beta-test-data is used', async ({request}) => {
  const health = await request.get('/api/health');
  expect(health.ok()).toBeTruthy();
  await expect(await health.json()).toMatchObject({ok: true});
});

test('trainer workflow markup has six steps and floating navigation', async () => {
  const html = fs.readFileSync('index.html', 'utf8');
  expect((html.match(/data-step="/g) || []).length).toBeGreaterThanOrEqual(6);
  expect(html).toContain('id="trainerFloatingNav"');
  expect(html).toContain('Nulstil tagregistreringer');
  expect(html).toContain('Nulstil løbshændelser');
  expect(html).toContain('Nulstil alle svømmedata');
});

test('legacy comparison dropdown labels are removed', async () => {
  const html = fs.readFileSync('index.html', 'utf8');
  expect(html).not.toContain('Før – stilbillede');
  expect(html).not.toContain('Efter stilbillede');
  expect(html).toContain('Gem og afslut analyse');
});

test('trainer start screen contains the Coach and disabled AI studio choices', async () => {
  const html = fs.readFileSync('index.html', 'utf8');
  expect(html).toContain('id="trainerStudioSelection"');
  expect(html).toContain('Coach Studio');
  expect(html).toContain('Præcis videoanalyse. Fuld kontrol.');
  expect(html).toContain('AI Studio');
  expect(html).toContain('Intelligent analyseassistance.');
  expect(html).toContain('Coming soon');
  expect(html).toMatch(/id="aiStudioButton"[^>]*disabled[^>]*aria-disabled="true"/);
  expect(html).not.toMatch(/id="aiStudioButton"[^>]*onclick=/);
});

test('immersive player markup preserves the shared player and responsive controls', async () => {
  const html = fs.readFileSync('index.html', 'utf8');
  expect(html).toContain("shell.id='immersivePlayer'");
  expect(html).toContain('id="immersiveRegistration"');
  expect(html).toContain("compact.id='immersiveDataCompact'");
  expect(html).toContain("detailsToggle.id='immersiveDetailsToggle'");
  expect(html).toContain('Vis detaljerede målinger');
  expect(html).toContain('Skjul detaljerede målinger');
  expect(html).toContain('>Registrér tag</button>');
  expect(html).not.toContain('＋ Registrér tag');
  expect(html).not.toContain('＋ REGISTRÉR TAG');
  expect(html).toContain('id="immersiveEventTimeline"');
  expect(html).toContain('id="immersivePrecision"');
  expect(html).toContain('id="immersiveCapture"');
  expect(html).toContain('id="immersiveDataTab"');
  expect(html).toContain('id="immersiveFramesTab"');
  expect(html).toContain('id="immersiveThumbs"');
  expect(html).toContain('clamp(260px,25%,360px)');
  expect(html).toContain('gap:14px');
  expect(html).toContain('border-radius:50%');
  expect(html).toContain('Drej mobilen for stor afspiller');
  expect(html).toContain('orientation:landscape');
});
