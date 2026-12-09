// TK1 THE TOWN KNOWS YOU + TK2 errands: by REAL touch taps at 412x915. On the castle square it taps townsfolk (screen point of their body)
// and reads the line said (square townTalkSaid), then opens the errand panel and reads its asker.
// node e2e/tools/town-talk.mjs <port> <outdir> [query]   (dev server: npx vite --port <port> --strictPort in client/).
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5381';
const out = process.argv[3] ?? 'docs/art-sheets/town-talk';
const query = process.argv[4] ?? '';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&${query}`);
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
await page.evaluate(() => window.__ph3d.places.square().enter());
await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 20000 });
await page.waitForTimeout(4000);
const screenOf = (p, y) => page.evaluate(({ p, y }) => {
  const ph = window.__ph3d;
  const v = new (ph.rig.camera.position.constructor)(p.x / 32, y, p.y / 32).project(ph.rig.camera);
  const sx = ((v.x + 1) / 2) * innerWidth, sy = ((1 - v.y) / 2) * innerHeight;
  if (v.z > 1 || sx < 20 || sx > innerWidth - 20 || sy < 110 || sy > innerHeight - 130) return null;
  return { x: sx, y: sy };
}, { p, y });
const lines = [];
let shots = 0;
for (let round = 0; round < 6; round++) {
  const folk = await page.evaluate(() => window.__ph3d.places.square().townFolkAt());
  const me = await page.evaluate(() => ({ ...window.__ph3d.me.pos }));
  folk.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
  let tapped = false;
  for (const f of folk) {
    const pt = await screenOf(f, 0.9);
    if (!pt) continue;
    const before = await page.evaluate(() => window.__ph3d.places.square().townTalkSaid);
    const mePos = await page.evaluate(() => ({ ...window.__ph3d.me.pos }));
    await page.touchscreen.tap(pt.x, pt.y);
    await page.waitForTimeout(700);
    const after = await page.evaluate(() => window.__ph3d.places.square().townTalkSaid);
    const meAfter = await page.evaluate(() => ({ ...window.__ph3d.me.pos }));
    if (after.n > before.n) {
      lines.push({ id: after.id, walkedPx: Math.round(Math.hypot(meAfter.x - mePos.x, meAfter.y - mePos.y)) });
      if (shots < 3) await page.screenshot({ path: `${out}/talk-${shots++}.png` });
      tapped = true;
      await page.waitForTimeout(1500);
      break;
    }
  }
  if (!tapped) { await page.waitForTimeout(2500); }
}
await page.evaluate(() => window.__ph3d.places.square().openErrand());
await page.waitForTimeout(1200);
const errand = await page.evaluate(() => document.querySelector('.square-errand-panel')?.textContent?.replace(/\s+/g, ' ').slice(0, 300) ?? null);
await page.screenshot({ path: `${out}/errand.png` });
console.log(JSON.stringify({ lines, errand, errors: errors.slice(0, 5) }, null, 1));
await browser.close();
