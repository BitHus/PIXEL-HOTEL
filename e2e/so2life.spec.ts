// TESTER SO2 (8 Dec): at 360x780 the 'Today on the land' card (second land visit) must not cover the compass. FAILS while it does (LOW, SO2-1).
// Run: npx playwright test e2e/so2life.spec.ts   (against a running build: PH_URL=http://localhost:4173/ npx playwright test -c e2e/_so2.config.ts)
import { expect, test, type Page } from '@playwright/test';
test.skip(true, 'stale 3D spec (19 Dec): fails on this build (save key ph3d:...save.v55 is v56 now / old hooks); update before re-enabling');

const enter = async (page: Page) => {
  await page.evaluate(() => void (window as any).__ph3d.realm.askEnter());
  await page.waitForFunction(() => (window as any).__ph3d.realm.active && (window as any).__ph3d.realm.e2e.feet, null, { timeout: 40_000 });
};

test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });

test('the Today card leaves the compass free', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(`${process.env.PH_URL ?? '/'}?e2e&life=1&hour=12`);
  await page.getByLabel('Display name').fill('Tess');
  
  await page.getByText('Open my tavern').click();
  await page.waitForTimeout(4000);
  await enter(page);
  await page.waitForTimeout(3000);
  await page.evaluate(() => (window as any).__ph3d.realm.leave());
  await page.waitForTimeout(2000);
  await enter(page);
  const head = page.locator('.rl3d-today-head');
  await expect(head).toBeVisible();
  const card = (await head.locator('xpath=..').boundingBox())!;
  const compass = (await page.getByLabel(/^Compass: tap/).boundingBox())!;
  const w = Math.min(card.x + card.width, compass.x + compass.width) - Math.max(card.x, compass.x);
  const h = Math.min(card.y + card.height, compass.y + compass.height) - Math.max(card.y, compass.y);
  expect(w > 2 && h > 2, `overlap ${Math.round(w)}x${Math.round(h)} px`).toBe(false);
});
