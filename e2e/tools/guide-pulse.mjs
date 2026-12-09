// GUIDE PULSE (ui 9 Dec, owner: "a square round a round button is weird; the buttons themselves should pulse softly"). Walks the 7 shown
// guide V2 steps by setting the device guide state (done = the steps before it), reloads, shoots the screen right away and again once the
// stuck clock (GUIDE_STUCK_MS 10 s) ran out, plus a close crop of whatever the guide marks. Usage:
//   node e2e/tools/guide-pulse.mjs <port> <tag before|after> <w> <h>   (a build served on <port>; shots in docs/art-sheets/guide-pulse-9dec/)
import { mkdirSync } from 'fs';
import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
const port = process.argv[2] ?? '5372';
const tag = process.argv[3] ?? 'after';
const W = Number(process.argv[4] ?? 412);
const H = Number(process.argv[5] ?? 915);
const ONLY = process.argv[6] ? process.argv[6].split(',') : null;
const OUT = fileURLToPath(new URL('../../docs/art-sheets/guide-pulse-9dec', import.meta.url));
mkdirSync(OUT, { recursive: true });
const STEPS = ['walk', 'pour', 'brew', 'cook', 'prices', 'decorate', 'square'];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
const wait = (ms) => page.waitForTimeout(ms);
const url = `http://127.0.0.1:${port}/three.html?e2e&notitle`;
await page.goto(url);
await wait(5000);
if (await page.getByLabel('Display name').count()) {
  await page.getByLabel('Display name').fill('Tess');
  for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().click(); await wait(800); }
}
await wait(6000);
const key = await page.evaluate(() => Object.keys(localStorage).find((k) => k.endsWith('guide-v2')) ?? null);
console.log('guide key', key);
/** What the guide marks now: the element(s) and a crop box round them. */
const marks = () =>
  page.evaluate(() => {
    const els = [...document.querySelectorAll('.g2-hl, .g2-glow, .g2-point, .guide-self, .guide-pointer.on')].filter((e) => e.getClientRects().length > 0);
    return els.map((e) => {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      return { cls: String(e.className).slice(0, 60), x: r.x, y: r.y, w: r.width, h: r.height, anim: cs.animationName, shadow: cs.boxShadow.slice(0, 40), filter: cs.filter.slice(0, 50), radius: cs.borderRadius };
    });
  });
for (let i = 0; i < STEPS.length; i++) {
  const id = STEPS[i];
  if (ONLY && !ONLY.includes(id)) continue;
  await page.evaluate(([k, done]) => localStorage.setItem(k, JSON.stringify({ active: true, legacyDone: false, done, skipped: [], bonus: [] })), [key ?? 'pixel-hotel.three.pixel-hotel.guide-v2', STEPS.slice(0, i)]);
  await page.reload();
  await wait(7000);
  // The pour step: wait for the first guest's order card (the guide points at it), up to 60 s.
  if (id === 'pour') await page.waitForSelector('.g2-point', { timeout: 60000 }).catch(() => console.log('no order card'));
  for (const [phase, ms] of [['now', 0], ['stuck', 12000]]) {
    await wait(ms);
    const name = `${tag}-${W}-${i + 1}-${id}-${phase}`;
    await page.screenshot({ path: `${OUT}/${name}.png`, scale: 'css' });
    const m = await marks();
    console.log(name, JSON.stringify(m), (await page.evaluate(() => document.querySelector('.g2')?.innerText ?? '')).replace(/\n+/g, ' | ').slice(0, 60));
    const t = m.find((e) => !e.cls.includes('guide-pointer')) ?? m[0];
    if (t) {
      const pad = 36;
      const x = Math.max(0, t.x - pad);
      const y = Math.max(0, t.y - pad);
      await page.screenshot({ path: `${OUT}/${name}-crop.png`, clip: { x, y, width: Math.min(W - x, t.w + 2 * pad), height: Math.min(H - y, t.h + 2 * pad) } });
    }
  }
}
console.log('errors', errors);
await b.close();
