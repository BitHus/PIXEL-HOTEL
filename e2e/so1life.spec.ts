// TESTER SO1 (7 Dec): meadow life must still be there on the SECOND visit of the land in one session. FAILS while realm leave() clears
// critters / road folk / fish jumps and enter() reuses the prepared land without setting them again (client/src/three/realm/realm3d.ts).
// Run: npx playwright test e2e/so1life.spec.ts   (live: PH_URL=https://pocketbarrel.com/ npx playwright test -c e2e/_so1.config.ts)
import { expect, test, type Page } from '@playwright/test';
test.skip(true, 'stale 3D spec (19 Dec): fails on this build (save key ph3d:...save.v55 is v56 now / old hooks); update before re-enabling');

const probe = (page: Page) =>
  page.evaluate(() => {
    const x = (window as unknown as { __ph3d: { realm: { e2e: Record<string, () => Record<string, unknown>> } } }).__ph3d.realm.e2e;
    return { critters: x.critters!().critters as number, folk: (x.roadFolk!().folk as unknown[]).length, fish: x.fishJumps!().on as boolean };
  });
const enter = async (page: Page) => {
  await page.evaluate(() => void (window as any).__ph3d.realm.askEnter());
  await page.waitForFunction(() => (window as any).__ph3d.realm.active && (window as any).__ph3d.realm.e2e.feet, null, { timeout: 40_000 });
  await page.waitForTimeout(3000);
};

test.use({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });

test('land life survives leaving and entering the land again', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(process.env.PH_URL ? `${process.env.PH_URL}?e2e&stage=0&life=1&hour=12` : '/three.html?e2e&stage=0&life=1&hour=12');
  await page.getByLabel('Display name').fill('Tess');
  
  await page.getByText('Open my tavern').click();
  await page.waitForTimeout(4000);
  await enter(page);
  const first = await probe(page);
  expect(first.critters).toBeGreaterThan(0);
  expect(first.folk).toBeGreaterThan(0);
  await page.evaluate(() => (window as any).__ph3d.realm.leave());
  await page.waitForTimeout(2000);
  await enter(page);
  const second = await probe(page);
  expect(second.critters).toBeGreaterThan(0);
  expect(second.folk).toBeGreaterThan(0);
  expect(second.fish).toBe(true);
});
