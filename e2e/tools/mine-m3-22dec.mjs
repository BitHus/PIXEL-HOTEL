// MINE M3 + M4 22 DEC: a vein in the wall from first sight to the heart, and a cap that can be picked, at 390 x 780 and 1280 x 800. Fixed seed.
// The ore is dug with real run inputs (the avatar is set beside it). Usage: node e2e/tools/mine-m3-22dec.mjs <port> <outdir> [depth:seed,...]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5467';
const out = process.argv[3] ?? 'test-results/mine-m3';
const visits = (process.argv[4] ?? '1:1111,7:1098').split(',').map((v) => v.split(':').map(Number));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const errors = [];
for (const [i, [depth, seed]] of visits.entries()) {
  const size = i % 2 === 0 ? { w: 390, h: 780, touch: true } : { w: 1280, h: 800, touch: false };
  const ctx = await browser.newContext({ viewport: { width: size.w, height: size.h }, hasTouch: size.touch, isMobile: size.touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://127.0.0.1:${port}/three.html?notitle&e2e&square=0&stage=0`, { timeout: 120000 });
  await page.waitForTimeout(4000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => !!window.__ph3d?.mine, null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  const click = async (sel) => {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(700);
  };
  const shot = async (name) => {
    await page.screenshot({ path: `${out}/d${depth}-${name}.png` });
    console.log(`d${depth}`, name, JSON.stringify(await page.evaluate(() => ({ calls: window.__ph3d.mine.calls?.(), hp: window.__ph3d.api.state.run?.player.hp, toasts: [...document.querySelectorAll('.toast')].map((e) => e.textContent), signs: [...document.querySelectorAll('.mine-fork')].filter((e) => !e.hidden).map((e) => { const b = e.getBoundingClientRect(); return `${e.textContent} [${[b.left, b.top, b.width, b.height].map(Math.round)}]`; }) }))));
  };
  await page.evaluate(({ depth, seed }) => {
    const a = window.__ph3d.api;
    a.state.player.level = 5;
    a.state.player.mineDeepest = 10;
    if (depth > 4) a.state.player.gear.push('copper_pickaxe', 'iron_pickaxe', 'steel_pickaxe');
    const real = a.rng;
    let once = true;
    Object.defineProperty(a, 'rng', { configurable: true, writable: true, value: () => (once ? ((once = false), (seed + 0.5) / (2 ** 31 - 1)) : real()) });
    void window.__ph3d.mine.askEnter();
  }, { depth, seed });
  await page.waitForTimeout(800);
  await click('.confirm-take, button:has-text("Take it")');
  await click(`.mine-lift-btn[data-depth="${depth}"]`);
  await click('.confirm-yes');
  await page.waitForTimeout(4500);
  await shot('1-arrive');
  // Dig with real inputs, the avatar beside the ore; `stay` = where it stands (default: the cell before).
  const dig = (cellOf, fromOf, hits = 0) => page.evaluate(async ({ cellOf, fromOf, hits }) => {
    const api = window.__ph3d.api;
    const run = () => api.state.run;
    const v = run().dig.walls[0];
    const cols = run().map.cols;
    const all = [v.trunk[0] * 2 - v.trunk[1], ...v.trunk, ...v.fork[1].cells];
    const cell = all[cellOf];
    const from = all[fromOf];
    const p = run().player;
    p.x = ((from % cols) + 0.5) * 32;
    p.y = (Math.floor(from / cols) + 0.5) * 32;
    p.path = [];
    let n = 0;
    while (run()?.dig?.kinds[cell] && n < 40) {
      if (hits && n >= hits) return 'hit';
      window.__ph3d.mine.e2eInput({ t: 'click_dig', c: cell % cols, r: Math.floor(cell / cols) });
      n++;
      await new Promise((ok) => setTimeout(ok, 480));
    }
    return run()?.dig?.kinds[cell] === '' ? 'broken' : String(run()?.dig?.kinds[cell]);
  }, { cellOf, fromOf, hits });
  await page.evaluate(() => { window.__ph3d.api.state.run.enemies.length = 0; });
  console.log(await dig(1, 0, 2));
  await shot('2-mouth-hit');
  console.log(await dig(1, 0), await dig(2, 1));
  await page.waitForTimeout(3500);
  await shot('3-fork');
  console.log(await dig(3, 2));
  await page.waitForTimeout(900);
  await shot('4-loose-roof');
  await page.keyboard.down('c'); await page.waitForTimeout(900); await page.keyboard.up('c'); await page.waitForTimeout(700);
  await shot('5-turned');
  console.log(await dig(4, 3), await dig(5, 4));
  await page.waitForTimeout(600);
  await shot('6-heart');
  // The cap: walk beside it.
  const cap = await page.evaluate(() => {
    const r = window.__ph3d.api.state.run;
    let at = Object.entries(r.dig.finds ?? {}).find(([, f]) => f.kind === 'cap');
    if (!at) {
      // None on this floor: for the picture only, one is set on a dirt rock with floor beside it.
      const { cols } = r.map;
      const dirt = r.dig.kinds.findIndex((k, i) => k === 'dirt' && !r.dig.finds?.[i] && r.dig.kinds[i + cols] === '' && Math.abs((i % cols) - r.map.exit.c) + Math.abs(Math.floor(i / cols) - r.map.exit.r) > 6);
      if (dirt < 0) return null;
      (r.dig.finds ??= {})[dirt] = { kind: 'cap', cap: r.floor > 4 ? 'glowcap' : 'brown_cap' };
      at = [String(dirt)];
      console.log('planted');
    }
    const cell = Number(at[0]);
    const cols = r.map.cols;
    const o = [cols, 1, -1, -cols].find((x) => r.dig.kinds[cell + x] === '');
    r.player.x = (((cell + o) % cols) + 0.5) * 32;
    r.player.y = (Math.floor((cell + o) / cols) + 0.5) * 32;
    r.player.path = [];
    return cell;
  });
  if (cap !== null) {
    await page.keyboard.down('z'); await page.waitForTimeout(900); await page.keyboard.up('z');
    await page.waitForTimeout(2500);
    await shot('7-cap');
    await page.evaluate((cell) => window.__ph3d.mine.e2eInput({ t: 'click_dig', c: cell % 40, r: Math.floor(cell / 40), tap: true }), cap);
    await page.waitForTimeout(1300);
    console.log('bag', JSON.stringify(await page.evaluate(() => window.__ph3d.api.state.run.bag.slots)));
  }
  await ctx.close();
}
console.log('page errors', errors.length, errors.slice(0, 4).join(' | '));
await browser.close();
