import {test, expect} from '@playwright/test';

test('pending trainer registration cannot enter the approved trainer workflow', async ({page}, testInfo) => {
  const suffix = Date.now().toString(36);
  const username = `qa_pending_${suffix}`;
  const password = `synthetic-${suffix}-password`;

  await page.goto('/portal');
  await page.locator('#register input[name="first"]').fill('QaPending');
  await page.locator('#register input[name="initial"]').fill('T');
  await page.locator('#register input[name="username"]').fill(username);
  await page.locator('#register input[name="password"]').fill(password);
  await page.locator('#register select[name="role"]').selectOption('trainer');
  await expect(page.locator('#trainerInviteLabel')).toBeVisible();
  await page.locator('#register select[name="team"]').selectOption('AS2');
  await page.locator('#registerSubmit').click();
  await expect(page.locator('#output')).toContainText('Profilen er oprettet');

  await page.locator('#login input[name="username"]').fill(username);
  await page.locator('#login input[name="password"]').fill(password);
  await page.locator('#loginSubmit').click();
  await page.waitForURL('**/app');
  await expect(page.locator('#accountHeading')).toHaveText('Afventer trænergodkendelse');
  await expect(page.locator('#trainerProgress')).toBeHidden();
  await expect(page.locator('#accountPanel')).toBeVisible();
  await testInfo.attach('pending-trainer-profile.png', {
    body: await page.screenshot({fullPage: true}),
    contentType: 'image/png'
  });
});
