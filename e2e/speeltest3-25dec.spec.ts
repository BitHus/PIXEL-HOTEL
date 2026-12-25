// TESTER RUN 3, 25 Dec (pixel-hotel-team/SPEELTEST3-25dec.md): these fail until the bugs are fixed.
// Against a running preview: PB_URL=http://127.0.0.1:4893 npx playwright test e2e/speeltest3-25dec.spec.ts --project=phone
import { expect, test, type Page } from '@playwright/test';

const BASE = process.env.PB_URL ?? '';
type Hook = any;
/** shared/data/southBeach.json. */
/** The middle of the starter tavern's door mat (shared doorZoneRect: 64 x 64 above the bottom edge). */
const MAT = { x: 288, y: 480 };
const TOWER = { x: 86.5, y: 11.5 };
test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });

async function fresh(page: Page): Promise<void> {
  // The guide is off: its card takes the door button's place.
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  await page.goto(`${BASE}/?e2e&stage=0&hour=12`);
  await page.getByLabel('Display name').fill('Tester');
  await page.locator('.cm3d-go').click();
  await page.waitForFunction(() => (window as Hook).__ph3d?.api?.state?.playerCreated, null, { timeout: 60000 });
  await page.waitForTimeout(3000);
}

/** Two fingers beside each other, one on each half of the screen, turned a quarter. */
async function twist(page: Page, x: number, y: number, r: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const at = (a: number) => [{ x: x - r * Math.cos(a), y: y - r * Math.sin(a), id: 0 }, { x: x + r * Math.cos(a), y: y + r * Math.sin(a), id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(0)[0]!] });
  await page.waitForTimeout(30);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  for (let i = 1; i <= 25; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at((Math.PI / 2) * (i / 25)) });
    await page.waitForTimeout(28);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(1200);
}
const yaw = (page: Page): Promise<number> => page.evaluate(() => (window as Hook).__ph3d.rig.yaw);

test('1. your land: a two-finger twist turns the camera and does not walk', async ({ page }) => {
  test.setTimeout(120000);
  await fresh(page);
  await page.evaluate(() => { void (window as Hook).__ph3d.places.goPlace('realm'); });
  await page.waitForFunction(() => (window as Hook).__ph3d.realm?.e2e?.cell, null, { timeout: 60000 });
  await page.waitForTimeout(6000);
  const cell = () => page.evaluate(() => { const c = (window as Hook).__ph3d.realm.e2e.cell; return [c.x, c.z]; });
  const before = await yaw(page);
  const from = await cell();
  await twist(page, 180, 400, 80);
  expect.soft(Math.abs((await yaw(page)) - before), 'the camera turned').toBeGreaterThan(0.5);
  expect(await cell(), 'the doll stayed').toEqual(from);
});

test('2. "Out to the square" does not lie over the open bag', async ({ page }) => {
  test.setTimeout(120000);
  await fresh(page);
  // Stand still on the mat of the front door.
  await page.evaluate((to) => { const g = (window as Hook).__ph3d; g.me.follow([{ ...g.me.pos }, to], null, true); }, MAT);
  const offer = page.locator('.door-offer3d');
  await expect(offer, 'the door offer is there with the bag closed').toBeVisible({ timeout: 15000 });
  await page.locator('.hotbar-bag').tap();
  await page.waitForTimeout(1200);
  await expect(page.locator('.inv3d-cell').first()).toBeVisible();
  await expect(offer).toBeHidden();
});

test('3. beach lighthouse: a full turn of the camera on the terrace keeps the doll in view', async ({ page }) => {
  test.setTimeout(150000);
  await fresh(page);
  await page.evaluate(() => { void (window as Hook).__ph3d.places.enterBeach(); });
  await page.waitForFunction(() => (window as Hook).__ph3d.view.room.id === -130, null, { timeout: 30000 });
  await page.waitForTimeout(4000);
  // Onto the terrace (up the stairs by hand takes a minute; only the height matters here).
  await page.evaluate((to) => { const g = (window as Hook).__ph3d; g.me.follow([{ ...g.me.pos }, to], null, true); }, { x: (TOWER.x + 1.6) * 32, y: TOWER.y * 32 });
  await page.waitForFunction((x) => Math.abs((window as Hook).__ph3d.me.pos.x - x) < 4, (TOWER.x + 1.6) * 32, { timeout: 90000 });
  await page.waitForTimeout(2500);
  const doll = () => page.evaluate(() => { const g = (window as Hook).__ph3d; const p = g.rig.toScreen(g.me.c.root.position.clone()); return { x: p.x, y: p.y, h: g.me.c.root.position.y }; });
  const start = await doll();
  expect(start.h, 'the doll is up on the terrace').toBeGreaterThan(3);
  for (let i = 0; i < 4; i++) {
    await page.keyboard.down('c');
    await page.waitForTimeout(450);
    await page.keyboard.up('c');
    await page.waitForTimeout(900);
    const now = await doll();
    expect(Math.hypot(now.x - start.x, now.y - start.y), `after turn ${i + 1}`).toBeLessThan(150);
  }
});
