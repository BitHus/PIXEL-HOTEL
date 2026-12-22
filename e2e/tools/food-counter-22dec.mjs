// FOOD COUNTER (THE TAVERN LOOP, 22 Dec): puts a counter on the bar, fills it from the bag through the panel, a seated guest orders a dish,
// ONE tap on the guest serves it from the counter, take back returns the rest. node e2e/tools/food-counter-22dec.mjs <port> <outdir>   (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5391';
const out = process.argv[3] ?? 'tools/out/food-counter';
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const press = (l) => (touch ? l.tap() : l.click());
const report = {};
try {
  await page.goto(`http://localhost:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await press(page.getByText('Open my tavern', { exact: true }));
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  // The counter goes from the bag onto a free bar piece with the game's own placing call.
  report.placed = await page.evaluate(async () => {
    const { api } = window.__ph3d;
    const s = api.state;
    const taken = new Set(s.items.map((i) => i.onItemUid));
    const bar = s.items.filter((i) => i.typeId === 'bar' && !taken.has(i.uid)).at(-1);
    const uid = Math.max(...s.items.map((i) => i.uid)) + 1;
    api.commit({ ...s, player: { ...s.player, staged: false, materials: { ...s.player.materials, roasted_turnip: 7, potato_stew: 2, carrot_soup: 3 } },
      items: [...s.items, { ...bar, uid, typeId: 'food_counter', facing: 'down', onItemUid: bar.uid }], tavern: { ...s.tavern, taps: [] } });
    return uid;
  });
  await page.reload();
  await page.waitForFunction(() => window.__ph3d?.view?.room.kind === 'shop', null, { timeout: 90000 }).catch(() => {});
  report.kept = await page.evaluate(() => window.__ph3d?.api.state.items.filter((i) => i.typeId === 'food_counter').length);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/0-empty-${vw}.png` });
  const spot = () => page.evaluate(() => {
    const { view, rig } = window.__ph3d;
    const p = view.topOf(view.items.find((i) => i.typeId === 'food_counter').uid).clone();
    p.y -= 0.15;
    return rig.toScreen(p);
  });
  const tapAt = (p) => (touch ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
  await tapAt(await spot());
  const panel = page.locator('.stash-panel:visible');
  await panel.waitFor({ timeout: 8000 });
  for (const name of ['Roasted turnip', 'Potato stew', 'Carrot soup']) {
    await press(panel.locator('.stash-dish', { hasText: name }).first());
    await page.waitForTimeout(500);
  }
  await page.screenshot({ path: `${out}/1-panel-${vw}.png` });
  report.filled = await page.evaluate(() => window.__ph3d.api.state.tavern.stash);
  await press(panel.locator('.panel-close').first());
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/2-counter-${vw}.png` });
  await page.waitForFunction(() => window.__ph3d.api.state.tavern.guests.some((g) => g.phase === 'order' && g.order), null, { timeout: 100000 });
  await page.waitForTimeout(700);
  report.order = await page.evaluate(() => window.__ph3d.api.state.tavern.guests.find((g) => g.phase === 'order')?.order?.item);
  await page.screenshot({ path: `${out}/3-order-${vw}.png` });
  const before = await page.evaluate(() => window.__ph3d.api.state.tavern.stash.reduce((n, s) => n + s.plates, 0));
  await press(page.locator('.orders-chip:visible').first());
  await page.waitForFunction((n) => window.__ph3d.api.state.tavern.stash.reduce((a, s) => a + s.plates, 0) < n, before, { timeout: 15000 });
  await page.screenshot({ path: `${out}/4-fetch-${vw}.png` });
  await page.waitForFunction(() => window.__ph3d.api.state.tavern.guests.some((g) => g.phase === 'eat'), null, { timeout: 20000 });
  report.phase = await page.evaluate(() => window.__ph3d.api.state.tavern.guests.map((g) => g.phase));
  report.afterServe = await page.evaluate(() => window.__ph3d.api.state.tavern.stash);
  await page.waitForTimeout(600);
  await tapAt(await spot());
  await panel.waitFor({ timeout: 8000 });
  await press(panel.locator('.stash-slot:not(.empty)').first());
  await page.waitForTimeout(500);
  report.afterTake = await page.evaluate(() => ({ stash: window.__ph3d.api.state.tavern.stash, turnips: window.__ph3d.api.state.player.materials.roasted_turnip }));
} catch (e) {
  report.fail = String(e);
  await page.screenshot({ path: `${out}/fail-${vw}.png` }).catch(() => {});
}
report.errors = errors;
console.log(JSON.stringify(report, null, 1));
await browser.close();
