// TESTER 24 Dec evening: two bugs found by playing (FIXLIST-24dec-avond.md). Each test fails until its bug is fixed.
// Own preview server first, then: npx playwright test --config e2e/t24dec-avond.config.ts
import { expect, test, type Page } from '@playwright/test';

// phone size and touch in every project: the table tap uses 360 x 780
test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });

async function start(page: Page): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  await page.goto('/?e2e&stage=0');
  await page.getByLabel('Display name').fill('Tess', { timeout: 60_000 });
  await page.getByText('Open my tavern').tap();
  await page.waitForTimeout(8000);
  await page.locator('.gm3d-btn').tap();
  await page.locator('button[title^="Settings"]').first().tap();
  await page.getByText('Skip the guided first hour and open every place').tap();
  const yes = page.locator('.confirm-yes, .confirm-take').first();
  if (await yes.count()) await yes.tap();
  await page.waitForTimeout(800);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1000);
}

test('a drop on your land never lands on the tavern floor', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const api = (window as any).__ph3d.api;
    const s = api.state;
    api.commit({ ...s, player: { ...s.player, materials: { ...s.player.materials, stone: 5 } } });
    void (window as any).__ph3d.realm.enter();
  });
  await page.waitForTimeout(7000);
  await page.locator('.hotbar-bag').tap();
  await page.locator('.inv3d-cell[title^="Stone"]').first().tap();
  const drop = page.locator('.inv3d-drop');
  if (await drop.isVisible()) {
    await drop.tap();
    await page.getByRole('button', { name: 'Drop', exact: true }).last().tap();
    await page.waitForTimeout(600);
  }
  const inTavern = await page.evaluate(() => (window as any).__ph3d.api.state.rooms.find((r: any) => r.kind === 'shop').drops?.length ?? 0);
  expect(inTavern).toBe(0);
});

test('dragging a piece to the screen edge keeps the tavern in view', async ({ page }) => {
  await start(page);
  await page.locator('[title="Build (B)"]').tap();
  await page.waitForTimeout(1500);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number, y?: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: y! }] });
  // the starter table, at its place in the first view of a new tavern (360 x 780)
  await page.touchscreen.tap(195, 385);
  await page.waitForTimeout(900);
  await expect(page.getByRole('button', { name: 'Pick up', exact: true })).toBeVisible();
  await touch('touchStart', 195, 385);
  for (let i = 1; i <= 15; i++) {
    await touch('touchMove', 195 + i * 11, 385);
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(2000);
  await touch('touchEnd');
  await page.locator('[title="Build (B)"]').tap();
  await page.waitForTimeout(2500);
  const me = await page.evaluate(() => {
    const q = (window as any).__ph3d;
    const v = q.rig.toScreen(q.me.c.root.position.clone());
    return { x: v.x, y: v.y };
  });
  expect(me.x).toBeGreaterThan(0);
  expect(me.x).toBeLessThan(360);
});
