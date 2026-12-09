// ORDERS UI 9 DEC (ui worker): the everyday serving strip bottom left after the first-minutes cards are gone.
// node e2e/tools/orders-ui-9dec.mjs <tag> [W H] (dev server on 5363). A new game in the real 3D tavern, then the save gets renown 150 and the
// guide done (no learn cards), then a SECOND strip (same module, same classes, same parent) is driven with fixed chips so every state shows
// at once; the real strip is hidden for those shots. Shots: docs/art-sheets/orders-ui-9dec/<tag>-<W>-<n>.png
import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
const OUT = fileURLToPath(new URL('../../docs/art-sheets/orders-ui-9dec', import.meta.url));
const tag = process.argv[2] ?? 'before';
const W = Number(process.argv[3] ?? 412), H = Number(process.argv[4] ?? 915);
const PORT = process.env.PORT ?? '5363';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference' });
const page = await ctx.newPage();
const log = [];
page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 200)));
page.on('console', (m) => m.type() === 'error' && log.push(m.text().slice(0, 160)));
await page.routeWebSocket(/.*/, () => {});
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => page.screenshot({ path: `${OUT}/${tag}-${W}-${name}.png`, scale: 'css' });
const url = `http://127.0.0.1:${PORT}/three.html?e2e&notitle&square=0`;
await page.goto(url);
await wait(5000);
if (await page.getByLabel('Display name').count()) {
  await page.getByLabel('Display name').fill('Tess');
  for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().click(); await wait(800); }
}
await wait(6000);
// Renown 60 (learn cards end at 40; the first staged step opens at 80) + guide done: the everyday strip (no learn cards).
const k = await page.evaluate(() => {
  const out = [];
  const api = window.__ph3d?.api;
  if (api?.state?.tavern) api.state = { ...api.state, tavern: { ...api.state.tavern, renown: 60 } };
  for (const key of Object.keys(localStorage)) {
    const raw = localStorage.getItem(key);
    if (!raw || raw[0] !== '{') continue;
    try {
      const o = JSON.parse(raw);
      if (typeof o?.state?.tavern?.renown === 'number') { o.state.tavern.renown = 60; localStorage.setItem(key, JSON.stringify(o)); out.push(key); }
      if (/guide.?v2/i.test(key)) { localStorage.setItem(key, JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] })); out.push(key); }
    } catch {}
  }
  return out;
});
console.log('patched', k);
await page.goto(url);
await wait(9000);
for (const t of ['Thanks', 'Continue', 'Play', 'Got it']) {
  const l = page.locator(`button:visible:has-text("${t}")`).first();
  if (await l.count()) await l.tap().catch(() => {});
}
await wait(1500);
await shot('0-room');
if (process.env.REAL) {
  // The REAL strip with real guests: wait for orders, tap the card, hold to pour, carry it, watch it leave.
  const cdp = await ctx.newCDPSession(page);
  const card = (sel) => page.evaluate((q) => { const c = document.querySelector(q); if (!c) return null; const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
  let c = null;
  for (let i = 0; i < 80 && !(c = await card('.orders-strip.ev:not([hidden]) .orders-chip')); i++) await wait(1500);
  console.log('first card', c);
  await wait(1000);
  await shot('r1-real-order');
  if (c) {
    await page.touchscreen.tap(c.x, c.y);
    for (let i = 0; i < 30 && !(await page.$('.orders-chip[data-state="pouring"]')); i++) await wait(400);
    await shot('r2-real-pouring');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: W / 2 + 60, y: 300, id: 1 }] });
    await wait(600);
    await shot('r3-real-hold');
    await wait(400);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await wait(900);
    await shot('r4-real-ready');
    const r = await card('.orders-strip.ev .orders-chip[data-state="ready"]');
    if (r) {
      await page.touchscreen.tap(r.x, r.y);
      for (let i = 0; i < 40 && !(await page.$('.orders-chip.leaving')); i++) await wait(150);
      await shot('r5-real-served');
    }
    await wait(2500);
    await shot('r6-real-after');
  }
  console.log('errors', JSON.stringify(log.slice(0, 6)));
  await b.close();
  process.exit(0);
}
// The fake strip: the same module the game uses, fed fixed chips.
// tag 'before' = the old strip: first run git show b73884ad:client/src/ui/ordersStrip.ts > client/src/ui/ordersStripBeforeTmp.ts (delete it after).
const fake = await page.evaluate(async (before) => {
  const mod = await import(before ? '/src/ui/ordersStripBeforeTmp.ts' : '/src/ui/ordersStrip.ts');
  const ui = document.getElementById('ui');
  const real = ui.querySelector('.orders-strip');
  if (real) real.style.display = 'none';
  const looks = {
    [-1]: { skin: '#e8b796', shirt: '#a22633' }, [-2]: { skin: '#c28569', shirt: '#0099db' }, [-3]: { skin: '#733e39', shirt: '#63c74d' },
    [-4]: { skin: '#ead4aa', shirt: '#feae34' }, [-5]: { skin: '#e4a672', shirt: '#68386c' },
  };
  const s = mod.createOrdersStrip(ui, { onChip: () => {}, onPutBack: () => {}, onGrabAll: () => {}, onServeAll: () => {}, who: (id) => looks[id] ?? null });
  window.__fakeStrip = s;
  return true;
}, tag === 'before');
const sync = (chips, tray, perfect = [], learn = false) => page.evaluate(([c, t, p, l]) => window.__fakeStrip.sync(c, t, l ? { on: true, name: (id) => id.replace(/_/g, ' ') } : undefined, p), [chips, tray, perfect, learn]);
const busy = [
  { guestId: -1, item: 'root_ale', patience: 0.14, urgent: true, state: 'waiting', where: 'table' },
  { guestId: -2, item: 'carrot_cider', patience: 0.42, urgent: false, state: 'ready', where: 'bar' },
  { guestId: -3, item: 'roasted_turnip', patience: 0.66, urgent: false, state: 'pouring', where: 'table' },
  { guestId: -4, item: 'root_ale', patience: 0.88, urgent: false, state: 'queued', where: 'table' },
  { guestId: -5, item: 'pumpkin_stout', patience: 0.97, urgent: false, state: 'waiting', where: 'bar' },
];
await sync(busy, ['carrot_cider', 'root_ale'], [true, false]);
await wait(900);
await shot('1-busy');
await sync(busy.slice(0, 4), ['carrot_cider', 'root_ale'], [true, false]);
await wait(900);
await shot('2-four-states');
await sync(busy.slice(0, 3), ['carrot_cider', 'root_ale', 'roasted_turnip']);
await wait(900);
await shot('2b-full-tray');
await sync([busy[0]], []);
await wait(900);
await shot('3-one-urgent');
// Leave: the ready one goes (served) -> look at the strip mid-animation.
await sync(busy.slice(0, 3), ['carrot_cider']);
await wait(600);
await sync([busy[0], busy[2]], []);
await wait(120);
await shot('4-serve-mid');
await wait(900);
await shot('5-after-serve');
// The strip crop (bottom 260 px) of the busy state, for the sheet.
await sync(busy, ['carrot_cider', 'root_ale'], [true, false]);
await wait(900);
await page.screenshot({ path: `${OUT}/${tag}-${W}-6-crop.png`, scale: 'css', clip: { x: 0, y: H - 260, width: W, height: 260 } });
// Hit boxes: every tappable element of the strip, and what overlaps the hotbar / stick zone.
const boxes = await page.evaluate(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
  const strips = [...document.querySelectorAll('.orders-strip')].filter((s) => s.style.display !== 'none');
  const s = strips[0];
  const hb = document.querySelector('.hotbar');
  return { strip: r(s), chips: [...s.querySelectorAll('.orders-chip')].map(r), tray: [...s.querySelectorAll('.orders-tray-icons img, .orders-putback, .orders-bulk:not([hidden])')].map(r), hotbar: hb ? r(hb) : null };
});
console.log(JSON.stringify(boxes));
console.log('errors', JSON.stringify(log.slice(0, 6)));
await b.close();
