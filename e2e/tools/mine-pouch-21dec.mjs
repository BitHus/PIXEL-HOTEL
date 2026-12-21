// DEV: mine pouches (surprise ladder V3) at 360 x 780: one of each tier lying in a real mine visit, one opened by a real tap, the compact card and
// its odds. Usage: PORT=5877 OUT=<dir> node e2e/tools/mine-pouch-21dec.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5877';
const OUT = process.env.OUT ?? 'test-results/mine-pouch';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 2 })).newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
page.on('console', (m) => m.type() === 'error' && console.error('console', m.text().slice(0, 300)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0`);
await page.waitForTimeout(3000);
const name = page.locator('input[type="text"], input:not([type])').first();
if (await name.count()) await name.fill('Tess');
const go = page.locator('button:has-text("Open my tavern")').first();
if (await go.count()) await go.dispatchEvent('click');
await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 60000 }).catch(async (e) => { await page.screenshot({ path: `${OUT}/stuck.png` }); throw e; });
await page.waitForTimeout(3000);
// A level 5 miner with a pickaxe; the run gets three closed pouches round the avatar.
await page.evaluate(async () => {
  const { api, mine } = window.__ph3d;
  api.state = { ...api.state, player: { ...api.state.player, level: 5, xp: Math.max(api.state.player.xp, 2000), gear: [...new Set([...api.state.player.gear, 'basic_pickaxe', 'pickaxe'])] } };
  const run = await api.mineStart(1);
  if (!run) throw new Error('no mine run');
  const p = run.player;
  run.enemies = [];
  run.pouches = { ...run.pouches, made: 3, popped: 0, ground: [[-40, 26, 'bronze'], [44, 20, 'gold'], [4, 46, 'diamond']].map(([dx, dy, tier], i) => ({ id: i + 1, tier, x: p.x + dx, y: p.y + dy, bornMs: 0 })) };
  api.state = { ...api.state, run };
  await mine.enter(run, false);
});
await page.waitForTimeout(4000);
await page.screenshot({ path: `${OUT}/lying.png` });
const spot = await page.evaluate(() => {
  const { mine, me } = window.__ph3d;
  const g = mine.run.pouches.ground.find((x) => x.tier === 'gold');
  const v = me.c.root.position.clone().set(g.x / 32, 0.25, g.y / 32).project(mine.camera);
  return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
});
await page.touchscreen.tap(spot.x, spot.y);
await page.waitForTimeout(250);
await page.screenshot({ path: `${OUT}/opening.png` });
await page.waitForSelector('.surprise-card:not([hidden])', { timeout: 20000 });
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/card.png` });
console.log(JSON.stringify(await page.evaluate(() => {
  const c = document.querySelector('.surprise-card').getBoundingClientRect();
  const { mine, me, api } = window.__ph3d;
  const v = me.c.root.position.clone().project(mine.camera);
  return { card: [c.left, c.top, c.right, c.bottom], feetY: ((1 - v.y) / 2) * innerHeight, ground: mine.run.pouches.ground.map((x) => x.tier), note: api.state.ledger.at(-1).note, hands: document.querySelector('.surprise-card').innerText };
})));
await page.locator('.surprise-card .sc-btn').tap();
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/odds.png` });
await browser.close();
