// MINE LANTERN 20 DEC look check (artist; copy of mine-pocket-20dec.mjs with the avatar 3 cells south of the chest): a mine visit lifted to depth 4 on a seed whose floor has a pocket; the avatar is put
// next to the chest, taps it (locked), solves the ring, opens the chest. Screens at 412 x 915.
// Usage: node e2e/tools/mine-pocket-20dec.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5321';
const out = process.argv[3] ?? 'docs/art-sheets/mine-lantern-20dec';
const SEED = Number(process.argv[4] ?? 1011);
mkdirSync(out, { recursive: true });
const url = `http://localhost:${port}/three.html?notitle&e2e`;

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(url);
await page.waitForTimeout(2500);
const click = async (sel) => {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(700);
};
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
await click('button:has-text("Open my tavern")');
await page.waitForTimeout(3500);
// A veteran at the lift; the api's rng gives the chosen seed once.
await page.evaluate((seed) => {
  const a = window.__ph3d.api;
  a.state.player.level = 3;
  a.state.player.mineDeepest = 8;
  const real = a.rng;
  let once = true;
  Object.defineProperty(a, 'rng', { configurable: true, writable: true, value: () => (once ? ((once = false), (seed - 0.5) / (2 ** 31 - 1)) : real()) });
  void window.__ph3d.mine.askEnter();
}, SEED);
await page.waitForTimeout(800);
await click('.mine-lift-btn[data-depth="4"]');
await click('.confirm-yes');
await page.waitForTimeout(3000);
const info = await page.evaluate(() => {
  const r = window.__ph3d.api.state.run;
  return { seed: r?.seed, floor: r?.floor, pocket: r?.dig?.hollow ?? null, cols: r?.map?.cols };
});
console.log('run', JSON.stringify(info));
if (!info.pocket) {
  console.log('no pocket on this floor (seam day?); try another seed');
  await browser.close();
  process.exit(1);
}
const cols = info.cols;
const chest = info.pocket.chest;
const cc = chest % cols;
const cr = Math.floor(chest / cols);
// Stand three cells south of the chest and let the camera settle.
await page.evaluate(([x, y]) => {
  const p = window.__ph3d.api.state.run.player;
  p.x = x;
  p.y = y;
  p.path = [];
}, [cc * 32 + 16, (cr + 3) * 32 + 16]);
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/1-pocket.png` });
const tap = async (cell) => {
  await page.evaluate(([c, r]) => window.__ph3d.mine.e2eInput({ t: "click_dig", c, r, tap: true }), [cell % cols, Math.floor(cell / cols)]);
  await page.waitForTimeout(900);
};
await tap(chest);
await page.screenshot({ path: `${out}/2-locked.png` });
// Solve: try each lantern order by the shared rule (fewest taps), recomputed from the live kinds.
for (let k = 0; k < 6; k++) {
  const next = await page.evaluate(() => {
    const r = window.__ph3d.api.state.run;
    const h = r.dig.hollow;
    if (h.open) return null;
    const lit = h.lanterns.map((c) => r.dig.kinds[c] === 'lantern_lit');
    const n = lit.length;
    let best = null;
    for (let mask = 1; mask < 1 << n; mask++) {
      const s = lit.slice();
      const taps = [];
      for (let i = 0; i < n; i++) if (mask & (1 << i)) {
        for (const j of [i - 1, i, i + 1]) s[(j + n) % n] = !s[(j + n) % n];
        taps.push(i);
      }
      if (s.every(Boolean) && (!best || taps.length < best.length)) best = taps;
    }
    return best ? h.lanterns[best[0]] : null;
  });
  if (next == null) break;
  await tap(next);
  if (k === 0) await page.screenshot({ path: `${out}/3-first-lantern.png` });
}
await page.screenshot({ path: `${out}/4-open.png` });
for (let k = 0; k < 4; k++) await tap(chest);
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/5-chest.png` });
const end = await page.evaluate(() => {
  const r = window.__ph3d.api.state.run;
  return { chest: r.dig.kinds[r.dig.hollow.chest], open: r.dig.hollow.open, bag: r.bag.slots, hud: document.querySelector('.mine3d-depth')?.textContent };
});
console.log('end', JSON.stringify(end));
console.log('console errors:', errors.length, errors.slice(0, 5).join(' | '));
await browser.close();
