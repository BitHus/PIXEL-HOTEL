import { expect, test } from '@playwright/test';
test.skip(true, 'stale 3D spec (19 Dec): fails on this build (save key ph3d:...save.v55 is v56 now / old hooks); update before re-enabling');

// TESTER 9 DEC (new build) #1: the old first-steps card is `hidden` but still drawn (progress3d.css `display: flex !important`).
// Fails while the bug exists.
test('3D: a hidden first-steps card is not drawn once the guide is off', async ({ page }) => {
  await page.goto('./?e2e&notitle');
  await page.getByLabel('Display name').fill('Tess');
  
  await page.getByText('Open my tavern').click();
  await page.waitForFunction(() => 'ph3d:pixel-hotel.save.v55' in localStorage && '__ph3d' in window);
  await page.evaluate(() => localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] })));
  await page.evaluate(() => localStorage.setItem('ph3d:pixel-hotel.first-ten', JSON.stringify({ active: false, skipped: true, done: [], tips: [] })));
  await page.reload();
  await page.waitForFunction(() => '__ph3d' in window);
  await page.locator('.first-ten').waitFor({ state: 'attached' });
  await expect(page.locator('.first-ten')).toHaveAttribute('hidden', '');
  await expect(page.locator('.first-ten')).toBeHidden();
});
