// TEMP coder harness (REVIEW 2 DEC H1): the rotate control never overlaps the corner stack, the top bar or the realm buttons. Built client on :4191.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const OUT = 'r3d8-shots';
mkdirSync(OUT, { recursive: true });
const VPS = { p: [360, 780, true], l: [780, 360, true], d: [1280, 800, false] };
const rects = (page) =>
  page.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' ? { x: r.x, y: r.y, w: r.width, h: r.height, cls: e.className.baseVal ?? e.className } : null; };
    const all = (sel) => [...document.querySelectorAll(sel)].map(vis).filter(Boolean);
    return { rot: all('#ui .rot3d-btn'), stack: all('#ui .hud3d-col .icon-btn'), top: all('#ui .hud3d-top > *'), realm: all('#ui .rl3d button') };
  });
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const check = (name, r, vw) => {
  const bad = [];
  for (const a of r.rot) {
    for (const b of [...r.stack, ...r.top, ...r.realm]) if (hit(a, b)) bad.push(`${a.cls} x ${b.cls}`);
    if (a.x + a.w > vw) bad.push(`${a.cls} off screen`);
  }
  console.log(name, 'rot', r.rot.map((a) => `${Math.round(a.x)},${Math.round(a.y)}`).join(' '), '| stack y', r.stack.map((a) => Math.round(a.y)).join(','), '| realm', r.realm.length, '| overlaps:', bad.length ? bad.join('; ') : 'none');
  return bad.length;
};
let fails = 0;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [name, [w, h, touch]] of Object.entries(VPS)) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto('http://localhost:4191/three.html?notitle&e2e');
  await page.waitForTimeout(3000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click();
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(3500);
  // Close anything that opened by itself (welcome card, guide popups) so the HUD shows.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  fails += check(`${name} tavern`, await rects(page), w);
  await page.screenshot({ path: `${OUT}/${name}-tavern.png` });
  // Short screens: the folded compass opens the turn buttons; check again open.
  const compass = page.locator('#ui .rot3d-compass');
  if (h <= 500 && (await compass.count())) {
    await compass.click();
    await page.waitForTimeout(250);
    fails += check(`${name} tavern open`, await rects(page), w);
    await page.screenshot({ path: `${OUT}/${name}-tavern-open.png` });
    const yaw0 = await page.evaluate(() => window.__ph3d.rig.yaw);
    await page.locator('#ui .rot3d-right').click();
    await page.waitForTimeout(600);
    console.log(name, 'turn right yaw', yaw0.toFixed(3), '->', (await page.evaluate(() => window.__ph3d.rig.yaw)).toFixed(3));
  }
  // The realm: its own buttons bottom-right.
  const entered = await page.evaluate(async () => { try { return await window.__ph3d.realm.enter(); } catch (e) { return String(e); } });
  await page.waitForTimeout(2500);
  fails += check(`${name} realm (${entered})`, await rects(page), w);
  await page.screenshot({ path: `${OUT}/${name}-realm.png` });
  console.log(name, 'errors', errors.length ? errors.slice(0, 5) : 'none');
  await ctx.close();
}
await browser.close();
console.log('OVERLAP FAILS', fails);
