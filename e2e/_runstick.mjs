// Q8 stick in the crypt and the mine (coder, 1 Dec): drives the floating stick with touch pointer events in a run at 360x780, 1280x800
// and landscape 780x360, prints how far the player walked, whether a floor tap walked (Joystick) and the stick-zone / disc overlap.
// Usage: node e2e/_runstick.mjs <port> <outdir>   (MODE=mine for the dig mine; PW_CHROME = chromium path)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5321';
const out = process.argv[3] ?? 'test-results/rs';
const url = `http://localhost:${port}/three.html?notitle&e2e`;
const mine = process.env.MODE === 'mine';
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h, touch] of [['phone', 360, 780, true], ['desk', 1280, 800, false], ['land', 780, 360, true]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(2500);
  const S = (n) => page.screenshot({ path: `${out}/${mine ? 'mine-' : ''}${name}-${n}.png` });
  const click = async (sel) => {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(700);
  };
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(3500);
  if (mine) await page.evaluate(() => { window.__ph3d.api.state.player.level = 3; void window.__ph3d.mine.askEnter(); });
  else await page.evaluate(() => { void window.__ph3d.crypt.askEnter(); });
  await page.waitForTimeout(800);
  await click('.confirm-yes');
  await page.waitForTimeout(2500);
  await page.evaluate(() => { window.__ph3d.stage.canvas.setPointerCapture = () => {}; }); // synthetic pointers cannot be captured
  const pos = () => page.evaluate(() => { const p = window.__ph3d.api.state.run.player; return { x: Math.round(p.x), y: Math.round(p.y) }; });
  const fire = (type, id, x, y) => page.evaluate(([t, i, px, py]) => {
    const c = window.__ph3d.stage.canvas;
    c.dispatchEvent(new PointerEvent(t, { pointerId: i, pointerType: 'touch', isPrimary: true, clientX: px, clientY: py, button: 0, buttons: t === 'pointerup' ? 0 : 1, bubbles: true }));
  }, [type, id, x, y]);
  const base = { x: Math.round(w * 0.15), y: Math.round(h * (w > h ? 0.6 : 0.8)) };
  const p0 = await pos();
  let moved = 'n/a (mouse: keys)';
  if (touch) {
    await fire('pointerdown', 5, base.x, base.y);
    for (const [dx, dy] of [[40, 0], [48, 0]]) await fire('pointermove', 5, base.x + dx, base.y + dy);
    await page.waitForTimeout(900);
    await S('01-stick');
    const p1 = await pos();
    await fire('pointerup', 5, base.x + 48, base.y);
    await page.waitForTimeout(500);
    const p2 = await pos();
    await page.waitForTimeout(500);
    const p3 = await pos();
    moved = `start ${JSON.stringify(p0)} held ${JSON.stringify(p1)} released ${JSON.stringify(p2)} settled ${JSON.stringify(p3)}`;
  } else {
    await page.keyboard.down('d');
    await page.waitForTimeout(900);
    await S('01-keys');
    const p1 = await pos();
    await page.keyboard.up('d');
    await page.waitForTimeout(500);
    moved = `start ${JSON.stringify(p0)} D held ${JSON.stringify(p1)} after ${JSON.stringify(await pos())}`;
  }
  // Overlap check: the stick zone (left 40%, portrait only below 55%) against the discs, the corner stack and the hud buttons.
  const boxes = await page.evaluate(() => {
    const r = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.offsetParent !== null).map((e) => { const b = e.getBoundingClientRect(); return { sel, x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; });
    return [...r('.fb3d-btn'), ...r('.run3d-corner'), ...r('.st3d-rest')];
  });
  const zone = { x: 0, y: w > h ? 0 : h * 0.55, w: w * 0.4, h: w > h ? h : h * 0.45 };
  const hit = boxes.filter((b) => !b.sel.startsWith('.st3d') && b.x < zone.x + zone.w && b.x + b.w > zone.x && b.y < zone.y + zone.h && b.y + b.h > zone.y);
  console.log(name, mine ? 'mine' : 'crypt', moved, '\n  zone', JSON.stringify(zone), '\n  boxes', JSON.stringify(boxes), '\n  overlapping the zone:', JSON.stringify(hit.map((b) => b.sel)), '\n  errors', errors.slice(0, 3));
  await ctx.close();
}
await browser.close();
