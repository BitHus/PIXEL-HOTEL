// R21-LOOK-W10 + R21-TR-7 (22 Dec): one short look at 360 x 780: the mine lift list with its find signs, then depth 1 beside the cart
// track's buffer stop and beside coal, with draw calls and triangles. Usage: node e2e/tools/minelift-22dec.mjs <port> <outdir>
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5467';
const out = process.argv[3] ?? 'docs/art-sheets/minelift-22dec';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const stats = {};
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0&stage=0`);
await page.waitForTimeout(4000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.click().catch(() => {});
  await page.waitForTimeout(900);
}
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await page.waitForTimeout(3000);
const click = async (sel) => {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(700);
};
async function shot(name, wait = 1800) {
  await page.waitForTimeout(wait);
  stats[name] = await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => {
    const i = window.__ph3d.stage.renderer.info.render;
    ok({ calls: i.calls, tris: i.triangles });
  })));
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log('shot', name, JSON.stringify(stats[name]));
}
await page.evaluate(() => {
  const a = window.__ph3d.api;
  a.state.player.level = 3;
  a.state.player.mineDeepest = 5;
  const real = a.rng;
  let once = true;
  Object.defineProperty(a, 'rng', { configurable: true, writable: true, value: () => (once ? ((once = false), (1011 - 0.5) / (2 ** 31 - 1)) : real()) });
  void window.__ph3d.mine.askEnter();
});
await page.waitForTimeout(800);
await click('.confirm-take, button:has-text("Take it")');
await shot('lift-list', 600);
console.log('lift', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.mine-lift *')].filter((e) => e.children.length === 0 && e.textContent).map((e) => e.textContent))));
await click('.mine-lift-btn[data-depth="4"]');
await shot('lift-list-depth4', 300);
await click('.mine-lift-btn[data-depth="1"]');
await click('.confirm-yes');
await page.waitForTimeout(3000);
await shot('d1-entry');
// Stand two cells down the track from the buffer stop.
const at = await page.evaluate(async () => {
  const { dressPlan } = await import('/src/three/mine/caveDress.ts');
  const { CAVE_DRESS } = await import('/src/three/mine/mineLooks.ts');
  const r = window.__ph3d.api.state.run;
  const plan = dressPlan(r, CAVE_DRESS);
  const tr = plan.filter((p) => p.kind === 'track');
  const b = plan.find((p) => p.kind === 'buffer');
  const t = tr[1] ?? tr[0];
  if (t) { r.player.x = t.x * 32; r.player.y = t.z * 32; r.player.path = []; }
  return { kinds: plan.reduce((o, p) => ((o[p.kind] = (o[p.kind] ?? 0) + 1), o), {}), buffer: b && [b.x, b.z, b.yaw], stand: t && [t.x, t.z] };
});
console.log('dress', JSON.stringify(at));
await shot('d1-track', 2500);
const coal = await page.evaluate(() => {
  const r = window.__ph3d.api.state.run;
  const cols = r.map.cols, rows = r.map.rows, k = r.dig.kinds;
  let best = null;
  for (let rr = 2; rr < rows - 2; rr++) for (let c = 2; c < cols - 2; c++) {
    if (k[rr * cols + c] || r.map.blocks[rr * cols + c] !== 'floor') continue;
    let n = 0;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) if (k[(rr + dr) * cols + c + dc] === 'coal') n++;
    if (!best || n > best.n) best = { c, r: rr, n };
  }
  if (best) { r.player.x = best.c * 32 + 16; r.player.y = best.r * 32 + 16; r.player.path = []; }
  return best;
});
console.log('coal', JSON.stringify(coal));
await shot('d1-coal', 2500);
writeFileSync(`${out}/stats.json`, JSON.stringify(stats, null, 1));
console.log('errors', errors.length, errors.slice(0, 6).join(' | ').slice(0, 800));
await browser.close();
