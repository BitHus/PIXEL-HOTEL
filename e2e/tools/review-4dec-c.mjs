// REVIEW 4 DEC, part C: Worlds map, build mode, lakeside, farm, crypt, mine, the land (realm, also ?life=1), the town (?square=1).
// node e2e/tools/review-4dec-c.mjs [worlds|lake|crypt|mine|realm|life|town|pc]
import { boot, buttons, launch, snap } from './review-4dec-lib.mjs';
const only = process.argv[2] ?? '';
const b = await launch();
const T = { timeout: 4000 };
const tapSel = async (page, sel) => { const l = page.locator(sel).first(); if (await l.count()) await l.tap(T).catch(() => l.dispatchEvent('click').catch(() => {})); await page.waitForTimeout(600); };
const yes = async (page) => { const y = page.locator('#ui button:visible').filter({ hasText: /^(Enter|Go|Go in|Yes)/ }).first(); if (await y.count()) await y.tap(T).catch(() => {}); };
const go = async (name, fn, opts = {}) => {
  if (only && only !== name) return;
  const { page, errors, ctx } = await boot(b, opts);
  try { await fn(page); } catch (e) { console.log(name, 'FAILED', String(e).slice(0, 300)); }
  console.log(name, 'errors', errors.slice(0, 3).join(' | ').slice(0, 300));
  await ctx.close();
};
await go('worlds', async (page) => {
  await tapSel(page, '#ui button[aria-label="Worlds: travel"], #ui button[title="Worlds: travel"]');
  await snap(page, '26-worlds-map', 900);
  await tapSel(page, '.tm-tab:has-text("Rooms")');
  await snap(page, '27-worlds-rooms', 500);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await tapSel(page, '#ui button[aria-label^="Build"]');
  await snap(page, '28-build-mode', 900);
  console.log(JSON.stringify(await buttons(page)));
});
await go('lake', async (page) => {
  await page.evaluate(() => window.__ph3d.places.openKind('lakeside'));
  await snap(page, '30-lakeside', 5000);
  await page.evaluate(() => window.__ph3d.places.openKind('farm'));
  await snap(page, '31-farm', 5000);
  await page.evaluate(() => window.__ph3d.places.openKind('hotel'));
  await snap(page, '32-hotel-room', 5000);
});
await go('crypt', async (page) => {
  await page.evaluate(() => void window.__ph3d.crypt.askEnter());
  await snap(page, '33-crypt-ask', 900);
  await yes(page);
  await snap(page, '34-crypt-run', 6000);
  console.log('crypt', await page.evaluate(() => window.__ph3d.crypt.active), JSON.stringify(await buttons(page)));
});
await go('mine', async (page) => {
  await page.evaluate(() => { window.__ph3d.api.state.player.level = 3; void window.__ph3d.mine.askEnter(); });
  await page.waitForTimeout(900);
  await yes(page);
  await snap(page, '35-mine-run', 6000);
  console.log('mine', await page.evaluate(() => window.__ph3d.mine.active), JSON.stringify(await buttons(page)));
});
const realm = (shot) => async (page) => {
  await page.evaluate(() => window.__ph3d.realm.enter());
  await snap(page, shot, 7000);
  console.log('realm', await page.evaluate(() => window.__ph3d.realm.active), JSON.stringify(await buttons(page)));
};
await go('realm', realm('36-land-realm'));
await go('life', realm('37-land-realm-life'), { query: 'square=0&life=1' });
await go('town', async (page) => {
  await snap(page, '38-town-start', 1500);
  console.log('square', await page.evaluate(() => !!window.__ph3d.places.square()?.inSquare), JSON.stringify(await buttons(page)));
}, { query: 'square=1' });
await go('pc', async (page) => {
  await page.evaluate(() => window.__ph3d.realm.enter());
  await snap(page, '39-land-realm-pc', 7000);
}, { pc: true, query: 'square=0&life=1' });
await b.close();
