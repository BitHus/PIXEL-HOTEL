// HUD 28 DEC (owner: 'the inventory sometimes bugs on PC when you drag it up'): node e2e/tools/bag-drag-28dec.mjs <port>
// Real mouse (1280x800) and real touch (360x780) drags on the handle, the Bag button and an empty slot, at several speeds.
import { chromium } from 'playwright';
const PORT = process.argv[2] ?? '5532';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const [W, H, phone] of [[1280, 800, false], [360, 780, true]]) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: phone, isMobile: phone, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)));
  await page.routeWebSocket(/ws|socket/, () => {});
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  await page.goto(`http://127.0.0.1:${PORT}/three.html?notitle&e2e&stage=0`, { timeout: 120000 });
  const go = page.locator('button:has-text("Open my tavern")').first();
  await go.waitFor({ timeout: 120000 });
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await page.waitForTimeout(500);
  await go.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop', null, { timeout: 120000 });
  await page.waitForTimeout(3000);
  const cdp = await ctx.newCDPSession(page);
  const at = (sel) => page.evaluate((s) => { const r = [...document.querySelectorAll(s)].at(-1).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
  const isOpen = () => page.evaluate(() => document.querySelector('#ui').classList.contains('inv3d-on'));
  const pull = async (sel, dy, steps) => {
    const p = await at(sel);
    if (phone) {
      const t = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: p.x, y }] });
      await t('touchStart', p.y);
      for (let i = 1; i <= steps; i++) await t('touchMove', p.y + (dy * i) / steps);
      await t('touchEnd');
    } else {
      await page.mouse.move(p.x, p.y);
      await page.mouse.down();
      for (let i = 1; i <= steps; i++) await page.mouse.move(p.x, p.y + (dy * i) / steps);
      await page.mouse.up();
    }
    await page.waitForTimeout(450);
  };
  const say = (name, got, want) => { if (got !== want) bad++; console.log(`${W} ${got === want ? 'ok ' : 'BAD'} ${name}: open=${got}`); };
  for (const [name, sel] of [['handle', '.inv3d-handle'], ['bag button', '.hotbar-bag'], ['slot', '.hotbar .hotbar-slot']]) for (const steps of [2, 5, 20]) {
    await pull(sel, -260, steps);
    say(`${name} up in ${steps} moves`, await isOpen(), true);
    if (await isOpen()) { await pull('.inv3d-handle', 300, steps); say(`handle down in ${steps} moves`, await isOpen(), false); }
    if (await isOpen()) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
  }
  // Tapping still works after all that, and moving the free pointer over the handle moves nothing.
  const press = async (sel) => { const p = await at(sel); await (phone ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y)); await page.waitForTimeout(450); };
  await press('.inv3d-handle'); say('handle tap', await isOpen(), true);
  await press('.inv3d-handle'); say('handle tap again', await isOpen(), false);
  await press('.hotbar-bag'); say('bag tap', await isOpen(), true);
  await press('.hotbar-bag'); say('bag tap again', await isOpen(), false);
  if (!phone) { const p = await at('.inv3d-handle'); await page.mouse.move(p.x, p.y); await page.mouse.move(p.x, p.y - 9); await page.mouse.move(p.x, p.y - 200, { steps: 4 }); say('free pointer over the handle', await isOpen(), false); }
  await ctx.close();
}
await b.close();
console.log(bad ? `${bad} BAD` : 'all ok');
process.exit(bad ? 1 : 0);
