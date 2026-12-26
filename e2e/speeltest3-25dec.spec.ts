// TESTER RUN 3, 25 Dec (pixel-hotel-team/SPEELTEST3-25dec.md): fixed the same day.
// Against a running preview: PB_URL=http://127.0.0.1:4893 npx playwright test e2e/speeltest3-25dec.spec.ts --project=phone
import { expect, test, type Page } from '@playwright/test';

const BASE = process.env.PB_URL ?? '';
type Hook = any;
/** shared/data/southBeach.json. */
/** The middle of the starter tavern's door mat (shared doorZoneRect: 64 x 64 above the bottom edge). */
const MAT = { x: 288, y: 480 };
const TOWER = { x: 86.5, y: 11.5 };
test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, launchOptions: { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] } });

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

/** Two fingers beside each other, one on each half of the screen, turned a quarter; `first` = the hand that lands first. */
async function twist(page: Page, first: 'left' | 'right', x = 180, y = 500, r = 80): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const s = first === 'left' ? 1 : -1;
  const at = (a: number) => [{ x: x - s * r * Math.cos(a), y: y - s * r * Math.sin(a), id: 0 }, { x: x + s * r * Math.cos(a), y: y + s * r * Math.sin(a), id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(0)[0]!] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  for (let i = 1; i <= 25; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at((Math.PI / 2) * (i / 25)) });
    await page.waitForTimeout(28);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(1200);
}
/** The camera on screen: your land has its own (reading the room's there showed 'no turn' for every twist). */
const yaw = (page: Page): Promise<number> => page.evaluate(() => { const g = (window as Hook).__ph3d; return g.realm?.active ? g.realm.yaw : g.rig.yaw; });

for (const first of ['left', 'right'] as const) {
  test(`1. your land: a two-finger twist (${first} hand first) turns the camera, never walks or digs`, async ({ page }) => {
    test.setTimeout(120000);
    await fresh(page);
    await page.evaluate(() => { void (window as Hook).__ph3d.places.goPlace('realm'); });
    await page.waitForFunction(() => (window as Hook).__ph3d.realm?.e2e?.cell, null, { timeout: 60000 });
    await page.waitForTimeout(6000);
    const now = () => page.evaluate(() => { const g = (window as Hook).__ph3d; const c = g.realm.e2e.cell; return JSON.stringify([c.x, c.z, g.api.state.player.materials, g.api.state.realm.chunks, g.api.state.realm.cracks]); });
    const before = await yaw(page);
    const from = await now();
    await twist(page, first, 135, 445, 70); // the right finger lands on ground within reach, the left one in the stick's corner
    expect.soft(Math.abs((await yaw(page)) - before), 'the camera turned').toBeGreaterThan(0.5);
    expect(await now(), 'the doll stayed, bag and ground too').toEqual(from);
  });

  test(`1b. tavern: a two-finger twist (${first} hand first) turns the camera and does not walk`, async ({ page }) => {
    test.setTimeout(120000);
    await fresh(page);
    const at = () => page.evaluate(() => { const p = (window as Hook).__ph3d.me.pos; return [Math.round(p.x), Math.round(p.y)]; });
    const before = await yaw(page);
    const from = await at();
    await twist(page, first);
    expect.soft(Math.abs((await yaw(page)) - before), 'the camera turned').toBeGreaterThan(0.5);
    expect(await at(), 'the doll stayed').toEqual(from);
  });
}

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

test('4. the mine: the bag and the depth card never lie over each other', async ({ page }) => {
  test.setTimeout(120000);
  await fresh(page);
  await page.evaluate(async () => { const { api, mine } = (window as Hook).__ph3d; const p = api.state.player; api.state = { ...api.state, player: { ...p, level: 5, xp: Math.max(p.xp, 2000), gear: [...new Set([...p.gear, 'basic_pickaxe', 'pickaxe'])] } }; await mine.enter(await api.mineStart(1), false); });
  await expect(page.locator('.mine3d-depth')).toBeVisible({ timeout: 30000 });
  await page.waitForTimeout(3000);
  const card = page.locator('.mine3d-more');
  const bag = page.locator('.run-bar:not([hidden]) .run-drawer, .run-drawer:visible').first();
  await page.locator('.mine3d-depth').tap();
  await expect(card).toBeVisible();
  await page.locator('.run-bag-pill:visible').tap();
  await expect(bag).toBeVisible();
  await expect(card).toBeHidden();
  await page.locator('.mine3d-depth').tap();
  await expect(card).toBeVisible();
  await expect(page.locator('.run-drawer:visible')).toHaveCount(0);
});
