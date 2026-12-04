// FREE LOOK check (coder 4 Dec): new game at 412x915 with touch; a two-finger drag (CDP touch events) pans the room view, then the view
// eases back onto the avatar after the idle time. Prints the camera ground centre over time; shots in the outdir.
// Usage: node e2e/tools/freelook.mjs <port> [outdir]   (dev server: npx vite --port <port> in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5293';
const out = process.argv[3] ?? 'test-results/freelook';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e`, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.locator('button:has-text("Next: your room")').first().waitFor({ timeout: 90000 }).catch(() => {});
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(800);
}
await page.waitForTimeout(5000);
await page.keyboard.press('Escape');
await page.waitForTimeout(600);
const cam = () =>
  page.evaluate(() => {
    const { rig, me, view } = window.__ph3d;
    const p = rig.camera.position;
    const g = rig.ground();
    return { kind: view.room.kind, look: rig.freeLooking, cam: [+p.x.toFixed(2), +p.z.toFixed(2)], g: [+g.x.toFixed(2), +g.z.toFixed(2)], me: [+me.c.root.position.x.toFixed(2), +me.c.root.position.z.toFixed(2)] };
  });
const cdp = await ctx.newCDPSession(page);
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1 })) });
console.log('before', JSON.stringify(await cam()));
await page.screenshot({ path: `${out}/1-before.png` });
// Two fingers in the right half (out of the stick zone), dragged together 160 px left and 120 px up.
let a = [250, 450];
let b = [330, 470];
await touch('touchStart', [a, b]);
for (let i = 1; i <= 16; i++) {
  await touch('touchMove', [[a[0] - i * 10, a[1] - i * 7.5], [b[0] - i * 10, b[1] - i * 7.5]]);
  await page.waitForTimeout(16);
}
await page.waitForTimeout(150);
await touch('touchEnd', []);
await page.waitForTimeout(400);
console.log('panned', JSON.stringify(await cam()));
await page.screenshot({ path: `${out}/2-panned.png` });
await page.waitForTimeout(2500);
console.log('2.9s', JSON.stringify(await cam()));
await page.waitForTimeout(2000);
console.log('4.9s', JSON.stringify(await cam()));
await page.screenshot({ path: `${out}/3-back.png` });
// Pinch only (fingers spread apart symmetric): must not pan.
const before = await cam();
await touch('touchStart', [[200, 500], [300, 500]]);
for (let i = 1; i <= 10; i++) {
  await touch('touchMove', [[200 - i * 6, 500], [300 + i * 6, 500]]);
  await page.waitForTimeout(16);
}
await touch('touchEnd', []);
await page.waitForTimeout(300);
const after = await cam();
console.log('pinch', JSON.stringify(after), 'look after pinch', after.look, 'before', JSON.stringify(before.cam));
console.log('errors', errors.length, errors.slice(0, 3));
await browser.close();
