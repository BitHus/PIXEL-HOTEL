// The Pebble Mite in the real mine on a phone (360 x 780), always the same floor and camera: as a stone, waking, running.
//   node e2e/tools/mite-mine-24dec.mjs <port> <outdir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
await ctx.routeWebSocket(/.*/, (ws) => ws.close());
await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR', String(e).slice(0, 200)));
await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 120000 });
const name = page.getByLabel('Display name');
await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
if (await name.count()) await name.fill('Robin');
const click = async (sel) => {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(900);
};
await click('button:has-text("Next: your room")');
await click('button:has-text("Open my tavern")');
await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
await page.waitForTimeout(2500);
await page.evaluate(() => {
  const a = window.__ph3d.api;
  a.state.player.level = 3;
  a.state.player.mineDeepest = 8;
  // The same floor every run: the seed is always drawn from this number.
  Object.defineProperty(a, 'rng', { configurable: true, writable: true, value: () => 1010.5 / (2 ** 31 - 1) });
  void window.__ph3d.mine.askEnter();
});
await page.waitForTimeout(800);
await click('.confirm-take, button:has-text("Take it")');
await click(`.mine-lift-btn[data-depth="${process.env.DEPTH ?? 4}"]`); // the stone goes by depth: 1 clay, 4 shale, 7 frost
await click('.confirm-yes');
await page.waitForFunction(() => window.__ph3d.mine.active && window.__ph3d.mine.run, null, { timeout: 30000 });
await page.waitForTimeout(6000);
// One enemy becomes the mite, on free floor beside the player. `hid` as the rules keep it; a far wake distance is not needed: it lies 1.6 cells off.
const place = (dx, dy, hid) => page.evaluate(([x, y, h]) => {
  const r = window.__ph3d.mine.run;
  const p = r.player;
  const id = 9001;
  r.enemies = r.enemies.filter((e) => e.id !== id);
  const base = { id, kind: 'pebble_mite', hp: 6, maxHp: 6, windupMs: 0, cooldownMs: 0, x: p.x + x, y: p.y + y };
  r.enemies.push(h ? { ...base, hid: true } : { ...base, upMs: 6000 });
  return { p: [p.x, p.y], kinds: r.enemies.map((e) => e.kind) };
}, [dx, dy, hid]);
const at = (process.env.AT ?? '40,40').split(',').map(Number);
console.log(JSON.stringify(await place(at[0], at[1], true)));
await page.waitForTimeout(700);
await page.screenshot({ path: `${out}/mine-hidden.png` });
await place(at[0] * 0.6, at[1] * 0.6, true); // now it is near enough: it wakes by the real rule
for (let i = 0; i < 6; i++) {
  await page.waitForTimeout(90);
  await page.screenshot({ path: `${out}/mine-run-${i}.png` });
}
console.log('mite after waking', JSON.stringify(await page.evaluate(() => window.__ph3d.mine.run.enemies.find((e) => e.kind === 'pebble_mite'))));
await browser.close();
