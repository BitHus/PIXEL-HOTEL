// 2.19 3D DRAWERS look: the inventory drawer (slides up) and the chat drawer (slides down) at phone portrait, phone landscape and desktop,
// opened by touch drags (CDP) and by keys. Usage: node e2e/tools/drawers_shot.mjs <port> <outdir> [tag]
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5208';
const out = process.argv[3] ?? '.';
const tag = process.argv[4] ?? 'drawers';
const url = `http://localhost:${port}/three.html?notitle&e2e`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

/** A one-finger touch drag through CDP from (x0, y0) to (x1, y1) in `steps` moves. */
async function touchDrag(page, x0, y0, x1, y1, steps = 8, stepMs = 16) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 1 }] });
  for (let i = 1; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    const y = y0 + ((y1 - y0) * i) / steps;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 1 }] });
    await page.waitForTimeout(stepMs);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

const box = async (page, sel) => page.locator(sel).first().boundingBox();

for (const [name, w, h] of [['phone', 360, 780], ['land', 780, 360], ['desk', 1280, 800]]) {
  const touch = name !== 'desk';
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(2500);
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
  await page.screenshot({ path: `${out}/${tag}-${name}-0-closed.png` });
  const state = () => page.evaluate(() => ({ inv: window.__ph3d.invDrawer?.isOpen, chat: window.__ph3d.chatDrawer?.isOpen }));

  // Inventory: drag the handle up (touch) or press I (desktop).
  const hb = await box(page, '.inv3d-handle');
  if (touch && hb) await touchDrag(page, hb.x + hb.width / 2, hb.y + hb.height / 2, hb.x + hb.width / 2, hb.y - h * 0.5);
  else await page.keyboard.press('i');
  await page.waitForTimeout(600);
  console.log(name, 'after inv open', JSON.stringify(await state()));
  await page.screenshot({ path: `${out}/${tag}-${name}-1-inv.png` });
  // Food & drink tab, the first item picked.
  await click('.inv3d-tab[data-tab="food"]');
  await click('.inv3d-grid .inv3d-cell');
  await page.screenshot({ path: `${out}/${tag}-${name}-2-inv-item.png` });
  // A bought chair: Furniture tab, pick it, Hotbar, then hotbar slot 2.
  await page.evaluate(async () => {
    const p = window.__ph3d;
    await p.api.grantGuide(300);
    await p.api.buyCatalog('chair');
    await p.inventory.refresh();
  });
  await click('.inv3d-tab[data-tab="furniture"]');
  await click('.inv3d-grid .inv3d-cell');
  console.log(name, 'chair actions', JSON.stringify(await page.locator('.inv3d-info .inv3d-act').allTextContents()));
  await click('.inv3d-info .inv3d-act:has-text("Hotbar")');
  await page.screenshot({ path: `${out}/${tag}-${name}-2b-assign.png` });
  const slot2 = page.locator('.hotbar [data-area="hotbar"][data-index="1"]').first();
  if (touch) await slot2.tap();
  else await slot2.click();
  await page.waitForTimeout(400);
  console.log(name, 'hotbar', JSON.stringify(await page.evaluate(() => window.__ph3d.inventory.inventory.hotbar)));
  // Close: drag the handle down.
  const hb2 = await box(page, '.inv3d-handle');
  if (touch && hb2) await touchDrag(page, hb2.x + hb2.width / 2, hb2.y + 4, hb2.x + hb2.width / 2, hb2.y + h * 0.6);
  else await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  console.log(name, 'after inv close', JSON.stringify(await state()));

  // Chat: emote a phrase (a local line), then drag the peek down (touch) or press Enter (desktop).
  await page.evaluate(() => window.__ph3d.chatBus.post({ kind: 'system', text: 'Level up! You are now level 2.' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${tag}-${name}-3-peek.png` });
  const cb = await box(page, '.ch3d-grab');
  if (touch && cb) await touchDrag(page, cb.x + cb.width / 2, cb.y + cb.height / 2, cb.x + cb.width / 2, cb.y + h * 0.45);
  else await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  console.log(name, 'after chat open', JSON.stringify(await state()));
  const input = page.locator('.ch3d-input');
  await input.fill('Hello tavern!');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${tag}-${name}-4-chat.png` });
  console.log(name, 'log', JSON.stringify(await page.locator('.ch3d-line').allTextContents()));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  console.log(name, 'after chat close', JSON.stringify(await state()));
  await page.screenshot({ path: `${out}/${tag}-${name}-5-bubble.png` });

  // The stick zone still moves: a drag in the lower left (portrait) / left (landscape) walks; no drawer opens.
  if (touch) {
    const x0 = w * 0.2;
    const y0 = name === 'phone' ? h * 0.7 : h * 0.55;
    const before = await page.evaluate(() => ({ x: window.__ph3d.me.pos.x, y: window.__ph3d.me.pos.y }));
    await touchDrag(page, x0, y0, x0 + 40, y0 - 10, 20, 40);
    const after = await page.evaluate(() => ({ x: window.__ph3d.me.pos.x, y: window.__ph3d.me.pos.y }));
    console.log(name, 'stick moved', JSON.stringify(before), JSON.stringify(after), JSON.stringify(await state()));
  }
  console.log(name, 'errors', JSON.stringify(errors.slice(0, 5)));
  await ctx.close();
}
await browser.close();
