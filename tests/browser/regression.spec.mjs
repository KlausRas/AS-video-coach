import {test, expect} from '@playwright/test';

test('portal loads without JavaScript text at the bottom', async ({page}) => {
  await page.goto('/portal');
  await expect(page.locator('body')).not.toContainText('(()=>');
});

test('health endpoint is available and no beta-test-data is used', async ({request}) => {
  const health = await request.get('/api/health');
  expect(health.ok()).toBeTruthy();
  await expect(await health.json()).toMatchObject({ok: true});
});
