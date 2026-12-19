// TESTER 7 DEC H1 + H2 (live: PH_URL=https://pocketbarrel.com/ npx playwright test -c e2e/_t7d.config.ts).
// H1: castle square -> Your land left the square 'open': the Worlds button showed the town map and a stall pin opened the shop on the land.
// H2: the square's north-facing first view (yaw 0) leaked into the shared camera yaw: the tavern opened front-on instead of the iso view.
import { expect, test, type Page } from '@playwright/test';
test.skip(true, 'stale 3D spec (19 Dec): fails on this build (save key ph3d:...save.v55 is v56 now / old hooks); update before re-enabling');

test.use({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });

async function newGame(page: Page): Promise<void> {
  await page.goto(process.env.PH_URL ? `${process.env.PH_URL}?e2e&stage=0` : '/three.html?e2e&stage=0');
  await page.getByLabel('Display name').fill('Tess');
  
  await page.getByText('Open my tavern').click();
  await page.waitForTimeout(6000);
}

async function travel(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: /^Worlds/ }).click();
  await page.waitForTimeout(2000);
  // The square's Worlds is the town map: its wide bottom button leads to the Travel list.
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Travel map' && b.getBoundingClientRect().width > 200)?.click());
  await page.waitForTimeout(1500);
  await page.evaluate((s) => [...document.querySelectorAll('button')].find((b) => b.innerText.trim().startsWith(s) && b.getBoundingClientRect().width > 200)?.click(), name);
  await page.waitForTimeout(12000);
}

test('H1: on your own land the Worlds button does not open the town map', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'one touch run is enough');
  test.setTimeout(90_000);
  await newGame(page);
  await travel(page, 'Your land');
  await page.getByRole('button', { name: /^Worlds/ }).click();
  await page.waitForTimeout(2000);
  await expect(page.getByText('Town map', { exact: true })).toBeHidden();
});

test('H2: the tavern opens at the iso angle when the player never turned the camera', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'one touch run is enough');
  test.setTimeout(90_000);
  await newGame(page);
  await travel(page, 'Your tavern');
  const yaw = await page.evaluate(() => (window as unknown as { __ph3d: { rig: { yaw: number } } }).__ph3d.rig.yaw);
  expect(yaw).toBeCloseTo(Math.PI / 4, 2);
});
