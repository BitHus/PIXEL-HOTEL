// node e2e/workshopSmelt.mjs [Vite URL]
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://127.0.0.1:5672';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 360, height: 780 } });
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  await page.goto(base + '/three.html?e2e&stage=0&notitle&hour=14', { timeout: 100000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view?.room.kind === 'shop');
  const amounts = () => page.evaluate(() => {
    const { wallet, materials } = window.__ph3d.api.state.player;
    return [wallet.gems, materials.copper_ore ?? 0, materials.copper_bar ?? 0];
  });
  for (const [width, height] of [[360, 780], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    const press = (button) => width === 360 ? button.tap() : button.click();
    await page.evaluate(async () => {
      const { api, tavern, panels } = window.__ph3d;
      panels.close();
      const s = api.state;
      api.commit({ ...s, player: { ...s.player, materials: { copper_ore: 12 }, wallet: { ...s.player.wallet, gems: 8 } } });
      await tavern.store.refresh();
      panels.show('workshop');
    });
    await press(page.locator('.workshop-panel [aria-label="Forge"]'));
    const row = page.locator('.smelt-row').first();
    for (const count of [1, 3]) {
      const before = await amounts();
      const button = count === 1 ? row.getByText('Smelt', { exact: true }) : row.locator('.make-max');
      for (const accept of [false, true]) {
        await press(button);
        assert.deepEqual(await amounts(), before);
        const dialog = page.locator('.confirm-panel');
        await dialog.waitFor({ timeout: 5000 });
        assert.match(await dialog.locator('.catalog-name').innerText(), new RegExp('^' + count + ' .*Copper bar', 'i'));
        assert.match(await dialog.locator('.catalog-sub').innerText(), new RegExp('Uses ' + count * 3 + ' .*Copper ore', 'i'));
        assert.equal(await dialog.locator('.confirm-yes').innerText(), 'Smelt for ' + count * 2);
        await press(dialog.locator(accept ? '.confirm-yes' : '.confirm-buttons .quiet'));
        await dialog.waitFor({ state: 'hidden' });
        assert.deepEqual(await amounts(), accept ? [before[0] - count * 2, before[1] - count * 3, before[2] + count] : before);
      }
      console.log(width, count, 'cancel and confirm OK');
    }
  }
} finally {
  await browser.close();
}
