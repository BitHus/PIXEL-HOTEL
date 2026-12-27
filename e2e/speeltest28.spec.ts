// TESTER 28, 27 Dec (pixel-hotel-team/speeltest-27dec-b/LIJST.md): failed until fixed on 27 Dec (speelfix29).
// Own preview: PB_URL=http://127.0.0.1:5128 npx playwright test --config e2e/speeltest28.config.ts
import { expect, test, type Page } from '@playwright/test';

type Hook = any;

async function start(page: Page, guide: object): Promise<void> {
  await page.addInitScript((g) => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    if (!localStorage.getItem('ph3d:pixel-hotel.guide-v2')) localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify(g));
  }, guide);
  await page.goto('/?e2e&stage=0&hour=12');
  await page.getByLabel('Display name').fill('Tester');
  await page.locator('.cm3d-go').click();
  await page.waitForFunction(() => (window as Hook).__ph3d?.view?.room?.kind === 'shop', null, { timeout: 60_000 });
  await page.waitForTimeout(3000);
}

test('1. the level chip can be tapped when you own gold', async ({ page }) => {
  test.setTimeout(90_000);
  await start(page, { active: false, legacyDone: true, done: [], skipped: [], bonus: [] });
  await page.evaluate(() => {
    const a = (window as Hook).__ph3d.api, s = a.state;
    a.commit({ ...s, player: { ...s.player, wallet: { gold: 7, gems: 4321 }, level: 34 } });
  });
  await page.waitForTimeout(3000);
  await page.reload();
  await page.waitForFunction(() => (window as Hook).__ph3d?.view?.room?.kind === 'shop', null, { timeout: 60_000 });
  await page.waitForTimeout(4000);
  expect(await page.evaluate(() => (window as Hook).__ph3d.api.state.player.wallet.gold)).toBe(7);
  await page.screenshot({ path: test.info().outputPath('chip.png') });
  const hit = await page.evaluate(() => {
    const chip = document.querySelector('.hud3d-lv')!, r = chip.getBoundingClientRect();
    const on = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return { chip: chip === on || chip.contains(on), on: on?.className };
  });
  expect(hit.chip, `the middle of the level chip is covered by ${hit.on}`).toBe(true);
});

test('2. a tap inside the ring of the cold hearth lights it', async ({ page }) => {
  test.setTimeout(120_000);
  await start(page, { active: true, legacyDone: false, turnStep: true, story: true, done: ['walk', 'turn', 'enter_tavern'], skipped: [], bonus: [] });
  await page.evaluate(async () => {
    const h = (window as Hook).__ph3d, s = h.api.state; // no guest in the way: an order hides the step
    h.api.commit({ ...s, tavern: { ...s.tavern, guests: [], nextGuestInMs: 600_000 } });
    await h.tavern.store.refresh();
  });
  await expect(page.getByText('Tap the cold hearth to light it').filter({ visible: true }).first()).toBeVisible({ timeout: 40_000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: test.info().outputPath('ring.png') });
  // the middle of the ring drawn on the floor in front of the hearth (game/highlight3d.ts, object 'hearth')
  const at = await page.evaluate(() => {
    const h = (window as Hook).__ph3d, w = h.view.world.hearthAt, p = h.me.c.root.position.clone();
    const s = h.rig.toScreen(p.set(w.x + 1.1, 0.02, w.z));
    return { x: s.x, y: s.y };
  });
  await page.touchscreen.tap(at.x + 10, at.y + 5); // inside the ring, on the far side of the hearth: 44 px from its mouth (HEARTH_TAP_PX) is just short
  await page.waitForTimeout(6000);
  await page.screenshot({ path: test.info().outputPath('after.png') });
  const done = await page.evaluate(() => JSON.parse(localStorage.getItem('ph3d:pixel-hotel.guide-v2')!).done);
  expect(done).toContain('light_hearth');
});

test('3. a turn with the bag open does not leave the view shifted once the bag closes (PC)', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await start(page, { active: false, legacyDone: true, done: [], skipped: [], bonus: [] });
  const feet = () => page.evaluate(() => {
    const h = (window as Hook).__ph3d, s = h.rig.toScreen(h.me.c.root.position);
    return { x: s.x, y: s.y, lift: h.rig.lift };
  });
  const bag = page.locator('.hotbar-bag');
  await bag.click();
  await page.waitForTimeout(1200);
  const open = await feet();
  await page.keyboard.down('c');
  await page.waitForTimeout(700);
  await page.keyboard.up('c');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: test.info().outputPath('turned.png') });
  await bag.click();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: test.info().outputPath('closed.png') });
  const shut = await feet();
  console.log(JSON.stringify({ open, shut }));
  expect(open.lift).toBeGreaterThan(0);
  expect(shut.lift).toBe(0);
  expect(shut.y).toBeGreaterThan(200);
  expect(shut.y).toBeLessThan(620);
});
