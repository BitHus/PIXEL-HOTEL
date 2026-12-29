// DEV: real taps on the bubble over a seller (fishmonger in the park, a stall on the square, Nella) must open its shop; and the park's fish stall
// when its file does not come (NOFILE=1: the plain stall). Usage: PORT=5963 OUT=<dir> [NOFILE=1] node e2e/tools/cue-bubble-tap.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5963', OUT = process.env.OUT ?? 'test-results/bubble';
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
let bad = 0;
try {
  const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  if (process.env.NOFILE) await page.route(/fish-stall.*\.glb/, (r) => (r.request().resourceType() === 'script' ? r.continue() : r.abort()));
  await page.routeWebSocket(/.*/, (ws) => { if (ws.url().includes(`:${PORT}`)) ws.connectToServer(); });
  await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0&hour=12`, { timeout: 180000 });
  const go = page.locator('button:has-text("Open my tavern")').first();
  await go.waitFor({ timeout: 120000 });
  await go.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.places, null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  for (const [place, id] of process.env.NOFILE ? [['park', 'fishmonger']] : [['park', 'fishmonger'], ['square', 'stall:seed_barrow'], ['beach', 'nella']]) {
    await page.evaluate((p) => { const s = window.__ph3d.places; void (p === 'square' ? s.square()?.enter('tavern') : p === 'beach' ? s.enterBeach() : s.goPlace ? s.goPlace('lakeside') : s.enterLake()); }, place);
    await page.waitForTimeout(7000);
    await page.evaluate((i) => { const h = window.__ph3d, c = h.nearCue.all.find((x) => x.id === i); if (!c) return console.error('no cue', i); const p = { x: c.x * 32, y: c.z * 32 }; h.me.place ? h.me.place(p) : h.me.follow([{ ...h.me.pos }, p], null, true); }, id);
    let on = false;
    for (let i = 0; i < 60 && !on; i++) { await page.waitForTimeout(300); on = await page.evaluate((x) => { const l = window.__ph3d.nearCue.lit; return l?.id === x && l.bubble; }, id); }
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}/${place}.png` });
    const at = await page.evaluate(() => { const r = document.querySelector('.nc-bubble.on')?.getBoundingClientRect(); return r ? [r.x + r.width / 2, r.y + r.height / 2] : null; });
    if (at) await page.touchscreen.tap(at[0], at[1]);
    await page.waitForTimeout(2500);
    const open = await page.evaluate(() => window.__ph3d.panels.open !== null || /Nella.s counter/.test(document.querySelector('#ui')?.innerText ?? ''));
    console.log(place, id, 'bubble', on, JSON.stringify(at), 'opened', open);
    if (!open) bad++;
    await page.screenshot({ path: `${OUT}/${place}-after.png` });
    await page.evaluate(() => window.__ph3d.panels.close());
    await page.waitForTimeout(600);
  }
} finally { await b.close(); }
process.exitCode = bad ? 1 : 0;
