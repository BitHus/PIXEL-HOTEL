// MINE M2 22 DEC (ui): the entry card, the one-line HUD (folded, open) and the action disc (pickaxe / sword) at 360 x 780 and 1280 x 800,
// with the boxes of every HUD part that overlap. Fixed seed. Usage: node e2e/tools/mine-m2-22dec.mjs <port> <outdir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5493';
const out = process.argv[3] ?? 'test-results/mine-m2';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const errors = [];
for (const size of [{ w: 360, h: 780, touch: true }, { w: 1280, h: 800, touch: false }]) {
  const ctx = await browser.newContext({ viewport: { width: size.w, height: size.h }, hasTouch: size.touch, isMobile: size.touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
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
  const shot = async (name) => {
    await page.screenshot({ path: `${out}/${name}-${size.w}.png` });
    console.log(name, size.w, JSON.stringify(await page.evaluate(() => {
      const act = document.querySelector('.fb3d-mine .fb3d-attack');
      const parts = [...document.querySelectorAll('.mine3d-top > *, .fb3d-mine button, .run3d-mine > *, .run-bar > *, .toast')]
        .filter((e) => e.checkVisibility({ opacityProperty: true }) && e.getBoundingClientRect().width > 0)
        .map((e) => ({ n: e.className.toString().split(' ').slice(0, 2).join('.'), t: e.textContent.slice(0, 60), b: e.getBoundingClientRect(), e }));
      const hits = [];
      for (const [i, a] of parts.entries()) for (const c of parts.slice(i + 1)) {
        if (a.e.contains(c.e) || c.e.contains(a.e)) continue;
        if (a.b.left < c.b.right - 1 && c.b.left < a.b.right - 1 && a.b.top < c.b.bottom - 1 && c.b.top < a.b.bottom - 1) hits.push(`${a.n} x ${c.n}`);
      }
      return { act: act?.dataset.act ?? null, hits, parts: parts.map((p) => `${p.n} [${[p.b.left, p.b.top, p.b.width, p.b.height].map(Math.round)}] ${p.t}`) };
    }), null, 1));
  };
  await page.evaluate(() => {
    const a = window.__ph3d.api;
    a.state.player.level = 3;
    a.state.player.mineDeepest = 8;
    const real = a.rng;
    let once = true;
    Object.defineProperty(a, 'rng', { configurable: true, writable: true, value: () => (once ? ((once = false), 1010.5 / (2 ** 31 - 1)) : real()) });
    void window.__ph3d.mine.askEnter();
  });
  await page.waitForTimeout(800);
  await click('.confirm-take, button:has-text("Take it")');
  await shot('card');
  await click('.mine-lift-btn[data-depth="4"]');
  await click('.confirm-yes');
  await page.waitForTimeout(3000);
  await shot('arrive');
  await page.waitForTimeout(9000);
  await shot('calm');
  await page.locator('.mine3d-depth').first().dispatchEvent('click');
  await page.waitForTimeout(400);
  await shot('open');
  // The bag open with ore and gems in it.
  await page.evaluate(() => {
    const r = window.__ph3d.api.state.run;
    r.bag.gems = 24;
    r.bag.slots.push({ kind: 'material', id: 'copper_ore', qty: 6 }, { kind: 'material', id: 'coal', qty: 3 });
  });
  await page.locator('.mine3d-depth').first().dispatchEvent('click');
  await page.waitForTimeout(500);
  await shot('gems');
  await page.locator('.run-bag-pill:visible').first().dispatchEvent('click');
  await page.waitForTimeout(400);
  await shot('bag');
  await page.evaluate(() => { window.__f = window.__ph3d.api.state.run.floor; window.__ph3d.api.state.run.floor = 6; });
  await page.waitForTimeout(400);
  await shot("cart");
  await page.evaluate(() => { window.__ph3d.api.state.run.floor = window.__f; });
  await page.locator('.run-bag-pill:visible').first().dispatchEvent('click');
  // A slime in reach: the disc turns into the sword.
  await page.evaluate(() => {
    const r = window.__ph3d.api.state.run;
    const e = r.enemies[0];
    if (e) { e.x = r.player.x + 34; e.y = r.player.y; e.hp = 99; }
  });
  await page.waitForTimeout(500);
  await shot('enemy');
  await ctx.close();
}
console.log('page errors', errors.length, errors.slice(0, 4).join(' | '));
await browser.close();
