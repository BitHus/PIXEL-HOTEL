// The mine as it is on a phone: whole screen at a depth, and a wider close-up; always the same floor and camera.
//   node e2e/tools/mine-rocks-24dec.mjs <port> <outdir>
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
// The lift stops at 7: for a deeper look its last stop is moved in this browser only.
if (Number(process.env.DEPTH) > 7) await page.route('**/config/mine.ts*', async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()).replace('[1, 4, 7]', `[1, 4, ${process.env.DEPTH}]`).replace('[\n\t1,\n\t4,\n\t7\n]', `[1, 4, ${process.env.DEPTH}]`) }); });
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
await page.evaluate((seed) => {
  const a = window.__ph3d.api;
  a.state.player.level = 3;
  a.state.player.mineDeepest = 12;
  // The same floor every run: the seed is always drawn from this number.
  Object.defineProperty(a, 'rng', { configurable: true, writable: true, value: () => seed / (2 ** 31 - 1) });
  void window.__ph3d.mine.askEnter();
}, Number(process.env.SEED ?? 1010) + 0.5); // SEED=n: another floor
await page.waitForTimeout(800);
await click('.confirm-take, button:has-text("Take it")');
await click(`.mine-lift-btn[data-depth="${process.env.DEPTH ?? 4}"]`); // the stone goes by depth: 1 clay, 4 shale, 7 frost
await click('.confirm-yes');
await page.waitForFunction(() => window.__ph3d.mine.active && window.__ph3d.mine.run, null, { timeout: 30000 });
await page.waitForTimeout(6000);
// MIX=1: the nodes nearest the player change places with other kinds of this floor, so more kinds stand on one screen (test only).
if (process.env.MIX) console.log(JSON.stringify(await page.evaluate((hurt) => {
  const r = window.__ph3d.mine.run;
  const { cols } = r.map;
  const k = r.dig.kinds;
  const [px, py] = [r.player.x / 32, r.player.y / 32];
  const d = (c) => Math.hypot((c % cols) + 0.5 - px, Math.floor(c / cols) + 0.5 - py);
  const cells = k.map((_, i) => i).filter((c) => k[c] && k[c] !== 'bedrock' && !/lantern|chest/.test(k[c]) && !r.dig.walls?.some((v) => [...v.trunk, ...v.fork[0].cells, ...v.fork[1].cells].includes(c))).sort((a, b) => d(a) - d(b));
  const want = ['silver', 'gold_rock', 'cobalt', 'copper', 'iron', 'mithril', 'crystal', 'gold_vein', 'diamond', 'coal', 'stone', 'clay', 'dirt'];
  let n = 0;
  for (const id of want) {
    const from = cells.findIndex((c, i) => i >= n && k[c] === id);
    if (from < 0) continue;
    [k[cells[n]], k[cells[from]]] = [k[cells[from]], k[cells[n]]];
    n++;
  }
  // HURT=1: some of them hit by the pickaxe as the rules store it.
  if (hurt) cells.slice(0, n).forEach((c, i) => { r.dig.hits[c] = { crystal: 6, iron: 4 }[k[c]] ?? 1; if (k[c] === 'dirt' || k[c] === 'clay') delete r.dig.hits[c]; });
  r.dig.rev = (r.dig.rev ?? 0) + 1;
  return cells.slice(0, n).map((c) => [k[c], d(c).toFixed(1)]);
}, !!process.env.HURT)));
// DROPS=1: the six ores and the six bars lie on the floor in front of the player (test only).
if (process.env.DROPS) await page.evaluate(() => {
  const r = window.__ph3d.mine.run;
  ['copper', 'iron', 'silver', 'gold', 'cobalt', 'mithril'].forEach((m, i) => ['ore', 'bar'].forEach((f, j) => (r.drops ??= []).push({ id: 90000 + i * 2 + j, item: `${m}_${f}`, qty: 1, rank: 'common', x: r.player.x + 14 + (i - 2.5) * 17 + j * 20, y: r.player.y + 14 - (i - 2.5) * 17 + j * 20, vx: 0, vy: 0, ageMs: 0, state: 'rest', full: true })));
});
await page.waitForTimeout(800);
const tag = `d${process.env.DEPTH ?? 4}${process.env.HURT ? '-hurt' : ''}`;
console.log('run seed', await page.evaluate(() => window.__ph3d.mine.run.seed), 'draw calls', await page.evaluate(() => window.__ph3d.mine.calls?.()), 'nodes', await page.evaluate(() => window.__ph3d.mine.run.dig.kinds.filter((k) => k && k !== 'bedrock').length));
await page.screenshot({ path: `${out}/${tag}.png` });
// DIG=iron: really digs that node by tapping it from the cell beside it: a picture per hit.
if (process.env.DIG) {
  console.log(JSON.stringify(await page.evaluate((id) => {
    const r = window.__ph3d.mine.run;
    const { cols } = r.map;
    const k = r.dig.kinds;
    const cell = k.map((_, i) => i).filter((c) => k[c] === id && !k[c + 1] && r.map.blocks[c + 1] === 'floor').sort((a, b) => Math.abs((a % cols) * 32 - r.player.x) + Math.abs(Math.floor(a / cols) * 32 - r.player.y) - Math.abs((b % cols) * 32 - r.player.x) - Math.abs(Math.floor(b / cols) * 32 - r.player.y))[0];
    if (cell === undefined) return 'none';
    r.enemies = [];
    r.player.x = ((cell % cols) + 1.45) * 32;
    r.player.y = (Math.floor(cell / cols) + 0.5) * 32;
    window.__cell = cell;
    return cell;
  }, process.env.DIG)));
  await page.waitForTimeout(700);
  for (let i = 0; i < 10; i++) {
    await page.touchscreen.tap(...(process.env.TAP ?? '190,345').split(',').map(Number));
    await page.waitForTimeout(650);
    const s = await page.evaluate(() => ({ kind: window.__ph3d.mine.run.dig.kinds[window.__cell], hits: window.__ph3d.mine.run.dig.hits[window.__cell] ?? 0, calls: window.__ph3d.mine.calls() }));
    console.log(JSON.stringify(s));
    await page.screenshot({ path: `${out}/dig-${process.env.DIG}-${i}.png`, clip: { x: 60, y: 250, width: 240, height: 220 } });
    if (!s.kind) break;
  }
}
await page.addStyleTag({ content: 'body > *:not(canvas):not(:has(canvas)) { visibility: hidden !important }' });
for (const [i, hold] of (process.env.YAWS ? [0, 1, 2, 3] : [0]).entries()) {
  if (hold) {
    await page.keyboard.down('c');
    await page.waitForTimeout(700);
    await page.keyboard.up('c');
    await page.waitForTimeout(700);
  }
  await page.setViewportSize({ width: 900, height: 780 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${tag}-wide${i}.png` });
}
await browser.close();
