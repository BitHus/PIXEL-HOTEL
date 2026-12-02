// CHAT BAR (ui 2 Dec, owner: "the chat as hidden as the inventory: ONE SMALL BAR you pull down"): at 412x915 and 360x780 (touch) forces
// the chat on (?chat, e2e only; CHAT_OFFLINE_ENABLED stays false), posts an online line, then checks the handle against the top bar,
// the compass and the guide card, the unread dot, a swipe down opens, a swipe up closes, a tap toggles.
// Usage (own dev server): cd client && npx vite --port 5293 ; node e2e/tools/chatbar.mjs 5293 <outdir> <tag>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5293';
const out = process.argv[3] ?? 'r3d10-shots';
const tag = process.argv[4] ?? 'chatbar';
mkdirSync(out, { recursive: true });
let fails = 0;
const fail = (m) => {
  fails++;
  console.log('  FAIL', m);
};
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

async function touchDrag(page, x0, y0, x1, y1, steps = 8, stepMs = 16) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 1 }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * i) / steps, y: y0 + ((y1 - y0) * i) / steps, id: 1 }] });
    await page.waitForTimeout(stepMs);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

for (const [name, w, h] of [
  ['p412', 412, 915],
  ['p360', 360, 780],
]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&chat`);
  await page.waitForTimeout(3000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await page.waitForFunction(() => window.__ph3d?.chatBus, null, { timeout: 30000 });
  await page.waitForTimeout(3000);
  // The old build has no ?chat: unhide the wrapper so the before shot shows the old peek.
  await page.evaluate(() => document.querySelector('#ui .ch3d')?.removeAttribute('hidden'));
  await page.evaluate(() => window.__ph3d.chatBus.post({ kind: 'say', who: 'Mira', text: 'Hi! Nice tavern, can I sit?' }));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${tag}-${name}-closed.png` });
  const boxes = await page.evaluate(() => {
    const r = (sel) => {
      const e = document.querySelector(sel);
      if (!e) return null;
      const s = getComputedStyle(e);
      const b = e.getBoundingClientRect();
      if (s.display === 'none' || s.visibility === 'hidden' || b.width === 0) return null;
      return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
    };
    return {
      handle: r('#ui .ch3d-handle') ?? r('#ui .ch3d-grab'),
      grip: r('#ui .ch3d-grip'),
      dot: r('#ui .ch3d-dot'),
      chip: r('#ui .hud3d-info'),
      top: r('#ui .hud3d-top'),
      compass: r('#ui .rot3d'),
      guide: r('#ui .g2.ui-panel'),
    };
  });
  console.log(name, JSON.stringify(boxes));
  const hit = (a, b) => a && b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const k of ['chip', 'top', 'compass', 'guide']) if (hit(boxes.handle, boxes[k])) fail(`${name}: chat handle overlaps ${k}`);
  if (boxes.handle && boxes.handle.h < 44) fail(`${name}: handle touch box ${boxes.handle.h} px tall`);
  if (tag.includes('after') && !boxes.dot) fail(`${name}: no unread dot after an online line`);
  const st = () => page.evaluate(() => window.__ph3d.chatDrawer?.isOpen);
  const hb = boxes.handle;
  if (hb) {
    await touchDrag(page, hb.x + hb.w / 2, hb.y + hb.h / 2, hb.x + hb.w / 2, hb.y + h * 0.4);
    await page.waitForTimeout(600);
    const o1 = await st();
    await page.screenshot({ path: `${out}/${tag}-${name}-open.png` });
    const dotOpen = await page.evaluate(() => !!document.querySelector('#ui .ch3d-dot:not([hidden])'));
    const hb2 = await page.evaluate(() => {
      // Open: swipe the sheet's bottom grip up.
      const b = (document.querySelector('#ui .ch3d-pull') ?? document.querySelector('#ui .ch3d-grab')).getBoundingClientRect();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    });
    await touchDrag(page, hb2.x, hb2.y, hb2.x, Math.max(1, hb2.y - h * 0.4));
    await page.waitForTimeout(600);
    const o2 = await st();
    await page.locator('#ui .ch3d-handle, #ui .ch3d-grab').first().tap();
    await page.waitForTimeout(600);
    const o3 = await st();
    // A tap on the handle again closes.
    await page.locator('#ui .ch3d-handle, #ui .ch3d-grab').first().tap();
    await page.waitForTimeout(600);
    const o4 = await st();
    if (tag.includes('after') && o4 !== false) fail(`${name}: second tap did not close`);
    console.log(name, 'swipe down open', o1, 'dot while open', dotOpen, 'swipe up open', o2, 'tap open', o3);
    if (tag.includes('after')) {
      if (o1 !== true) fail(`${name}: swipe down did not open`);
      if (dotOpen) fail(`${name}: unread dot still on after opening`);
      if (o2 !== false) fail(`${name}: swipe up did not close`);
      if (o3 !== true) fail(`${name}: tap did not open`);
    }
  }
  console.log(name, 'errors', JSON.stringify(errors.slice(0, 5)));
  await ctx.close();
}
await browser.close();
console.log(fails ? `FAILS ${fails}` : 'FAILS 0');
process.exit(fails ? 1 : 0);
