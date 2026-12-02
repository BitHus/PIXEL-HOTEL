// GH2/GH3 headless check (coder, 2 Dec): the Grand Hotel lobby, the lift plate, Lantern Landing and the suite round trip at 360x780 and 1280x800.
// Usage: start the client dev server (cd client && npx vite --port 5287 --strictPort), then: node tools/shot-hotel.mjs 5287 r3d8-shots
// Prints draw calls, triangles and point lights of the lobby and the landing, and every console error.
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5287';
const out = process.argv[3] ?? 'r3d8-shots';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [name, w, h, touch] of [['360x780', 360, 780, true], ['1280x800', 1280, 800, false]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
  await page.waitForTimeout(3000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(3500);
  const stats = () =>
    page.evaluate(() => {
      const { stage, view } = window.__ph3d;
      let lights = 0;
      stage.scene.traverse((o) => { if (o.isPointLight && o.visible) lights++; });
      const i = stage.renderer.info.render;
      return { room: view.room.id, calls: i.calls, tris: i.triangles, pointLights: lights };
    });
  const walkTo = (x, y) =>
    page.evaluate(async ([x, y]) => {
      const { api, me } = window.__ph3d;
      const path = await api.walk({ x, y });
      if (path) me.follow(path, null, true);
      return path ? path.length : -1;
    }, [x, y]);
  // Into the Grand Hotel by the Travel map pin.
  await page.locator('button[title*="Worlds"], button[aria-label*="Worlds"], button:has-text("Worlds")').first().dispatchEvent('click');
  await page.waitForTimeout(700);
  const pinOpen = await page.locator('.tm-pin.pin-grand:not([disabled])').count();
  await page.screenshot({ path: `${out}/hotel-map-${name}.png` });
  await page.locator('.tm-pin.pin-grand').first().dispatchEvent('click');
  await page.waitForTimeout(4500);
  console.log(name, 'pin open', pinOpen, 'lobby', JSON.stringify(await stats()));
  await page.screenshot({ path: `${out}/hotel-lobby-${name}.png` });
  // Walk onto the lift spot: the lift plate opens.
  console.log(name, 'walk to lift', await walkTo(96, 16));
  await page.waitForTimeout(3500);
  const liftOpen = await page.locator('.hotel-lift:not([hidden])').count();
  const rows = await page.locator('.hotel-lift .hl-row').allInnerTexts();
  console.log(name, 'lift open', liftOpen, JSON.stringify(rows.map((r) => r.replace(/\s+/g, ' '))));
  await page.screenshot({ path: `${out}/hotel-lift-${name}.png` });
  const small = await page.evaluate(() => [...document.querySelectorAll('.hotel-lift button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.className));
  console.log(name, 'small lift targets', JSON.stringify(small));
  // Up to Lantern Landing.
  await page.locator('.hotel-lift .hl-row:has-text("Lantern Landing")').first().dispatchEvent('click');
  await page.waitForTimeout(3500);
  console.log(name, 'landing', JSON.stringify(await stats()));
  await page.screenshot({ path: `${out}/hotel-landing-${name}.png` });
  // Your door (slot 3, cols 10-11): into the suite at its main door.
  console.log(name, 'walk to own door', await walkTo(352, 16));
  await page.waitForTimeout(4500);
  const suite = await page.evaluate(() => window.__ph3d.view.room);
  console.log(name, 'after own door: room', suite.id, suite.kind);
  await page.screenshot({ path: `${out}/hotel-suite-${name}.png` });
  // And out by the suite's main door: back on the landing (20 round trips headless are the tester's; one here).
  const door = await page.evaluate(() => { const r = window.__ph3d.view.room; return { x: r.w / 2, y: r.h - 16 }; });
  await page.evaluate(async ([x, y]) => { const { api, me } = window.__ph3d; const p = await api.walk({ x: x - 100, y: y - 80 }); if (p) me.follow(p); }, [door.x, door.y]);
  await page.waitForTimeout(2500);
  await walkTo(door.x, door.y);
  await page.waitForTimeout(4500);
  console.log(name, 'after main door: room', await page.evaluate(() => window.__ph3d.view.room.id));
  // More round trips: landing own door -> suite -> main door -> landing.
  const trips = [];
  for (let k = 0; k < 4; k++) {
    await walkTo(352, 16);
    await page.waitForTimeout(2600);
    const a = await page.evaluate(() => window.__ph3d.view.room.id);
    await page.evaluate(async ([x, y]) => { const { api, me } = window.__ph3d; const p = await api.walk({ x: x - 100, y: y - 80 }); if (p) me.follow(p); }, [door.x, door.y]);
    await page.waitForTimeout(1800);
    await walkTo(door.x, door.y);
    await page.waitForTimeout(2600);
    trips.push(`${a}>${await page.evaluate(() => window.__ph3d.view.room.id)}`);
  }
  console.log(name, 'round trips', trips.join(' '));
  console.log(name, 'errors', errors.length, errors.join(' | ').slice(0, 600));
  await ctx.close();
}
await browser.close();
