// DEV: a crypt floor chest goes closed into the bag (SAVE 95), stays after a fall and opens at home.
// END=abandon: the chests of the run stay behind instead. Usage: PORT=5722 END=fall W=360 H=780 OUT=<dir> node e2e/tools/crypt-chest-1jan.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const { PORT = '5722', OUT = 'test-results/crypt-chest', W = '360', H = '780', END = 'fall' } = process.env;
mkdirSync(OUT, { recursive: true });
const phone = +W < 700;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: +W, height: +H }, hasTouch: phone, isMobile: phone })).newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
page.on('console', (m) => m.type() === 'error' && console.error('console', m.text().slice(0, 300)));
await page.routeWebSocket(/.*/, () => {});
const shot = (n) => page.screenshot({ path: `${OUT}/${W}-${n}.png` });
const finds = () => page.evaluate(() => (window.__ph3d.api.state.player.closedFinds ?? []).map((f) => `${f.source}:${f.tier}:${JSON.stringify(f.loot)}`));
const boot = async () => {
await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0`);
await page.waitForFunction(() => window.__ph3d?.surprise || [...document.querySelectorAll('button')].some((x) => /Open my tavern/.test(x.textContent)), null, { timeout: 120000 });
await page.waitForTimeout(1500);
const go = page.locator('button:has-text("Open my tavern")').first();
if (await go.count()) await go.click();
await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 90000 });
await page.waitForTimeout(3000);
};
await boot();
await page.evaluate(async () => {
  const { api, crypt } = window.__ph3d;
  api.state = { ...api.state, hintsDone: 9, player: { ...api.state.player, level: 5, xp: 2000 } };
  await api.forge('basic_sword');
  await api.holdTool('weapon');
  const run = await api.dungeonStart([]);
  const p = run.player;
  const m = run.map;
  const free = [];
  for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) {
    const x = (c + 0.5) * 32, y = (r + 0.5) * 32, d = Math.hypot(x - p.x, y - p.y);
    if (m.blocks[r * m.cols + c] === 'floor' && d > 60 && d < 110 && free.every((f) => Math.hypot(f.x - x, f.y - y) > 60)) free.push({ x, y });
  }
  window.__foe = run.enemies[0];
  run.enemies = [];
  delete run.packs;
  run.chests = free.slice(0, 2).map((f, i) => ({ id: 901 + i, kind: i ? 'golden' : 'wooden', mimic: false, opened: false, ...f }));
  run.caches = { floor: 1, total: 2, opened: 0, kept: [] };
  api.state = { ...api.state, run };
  await crypt.enter(run, false);
});
await page.waitForTimeout(5000);
await shot('1-standing');
for (let i = 0; i < 2; i++) {
  for (let n = 0; n < 4; n++) {
    const spot = await page.evaluate((k) => {
      const { api, crypt } = window.__ph3d;
      const c = api.state.run.chests[k];
      if (c.opened) return null;
      const v = new crypt.camera.position.constructor(c.x / 32, 0.3, c.y / 32).project(crypt.camera);
      return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
    }, i);
    if (!spot) break;
    await (phone ? page.touchscreen.tap(spot.x, spot.y) : page.mouse.click(spot.x, spot.y));
    await page.waitForFunction((k) => window.__ph3d.api.state.run.chests[k].opened, i, { timeout: 6000, polling: 50 }).catch(() => {});
  }
  await page.waitForFunction((n) => (window.__ph3d.api.state.player.closedFinds ?? []).length > n, i, { timeout: 25000 });
  await shot(`2-taking${i}`);
  await page.waitForTimeout(900);
  await shot(`3-taken${i}`);
}
console.log('taken', await finds());
await page.waitForTimeout(1500);
await page.evaluate(() => window.__ph3d.crypt.bar.openBag());
await page.waitForTimeout(400);
await shot('4-runbag');
await page.locator('.run-finds:visible').first().click({ timeout: 8000 });
await page.waitForTimeout(400);
await shot('5-card');
await page.keyboard.press('Escape');
if (END === 'abandon') {
  await page.locator('.run-abandon:visible').first().click({ timeout: 8000 });
  await page.waitForTimeout(500);
  await shot('5b-abandon');
  await page.locator('.confirm-panel button:has-text("Abandon")').last().click({ timeout: 8000 });
} else
  await page.evaluate(() => { const { api } = window.__ph3d; const p = api.state.run.player; api.state = { ...api.state, run: { ...api.state.run, enemies: [{ ...window.__foe, x: p.x + 24, y: p.y, attackMin: 99, attackMax: 99, damage: 99, asleep: false }], player: { ...p, hp: 1 } } }; });
await page.waitForFunction(() => !window.__ph3d.api.state.run, null, { timeout: 60000 });
await page.waitForTimeout(3500);
await shot('6-fell');
await boot();
console.log(`after ${END} + reload`, await finds());
if (END === 'abandon') { await browser.close(); process.exit(0); }
await page.locator('.hotbar-bag').first()[phone ? 'tap' : 'click']();
await page.waitForTimeout(900);
await shot('7-bag');
await page.locator('[data-id^="find:crypt_golden"], [aria-label*="Golden chest"], [title*="Golden chest"]').first().click({ timeout: 10000 });
await page.waitForTimeout(400);
await shot('8-card-home');
await page.locator('.find-card .fc-main').click();
await page.waitForTimeout(1300);
await shot('9-opened');
console.log('left', await finds(), await page.evaluate(() => window.__ph3d.api.state.ledger.at(-1)));
await browser.close();
