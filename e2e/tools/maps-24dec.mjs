// MAPS 24 DEC look check: the World page on a fresh save (locked places) and with everything open (?stage=0), a picked place, the Town page,
// and an audit (targets under 44 px, words that overlap each other / a picture or leave the board).
// node e2e/tools/maps-24dec.mjs <port> <outdir> <w> <h> <tag>   (dev server: npm run dev -w client -- --port <port> --strictPort)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5247', out = 'maps-out', w = '360', h = '780', tag = 'after'] = process.argv.slice(2);
const W = Number(w), H = Number(h), phone = W < 700;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });

async function run(open) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, (ws) => ws.close());
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  await page.goto(`http://127.0.0.1:${port}/three.html?notitle&e2e${open ? '&stage=0' : ''}`, { timeout: 120000 });
  const name = page.getByLabel('Display name');
  await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
  if (await name.count()) {
    await name.fill('Robin');
    for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().click().catch(() => {}); await page.waitForTimeout(900); }
  }
  await page.waitForFunction(() => window.__ph3d?.places, null, { timeout: 90000 });
  await page.waitForTimeout(4000);
  const tap = async (sel, wait = 700) => {
    const l = page.locator(sel).first();
    if (!(await l.count())) return console.log('missing', sel);
    await l.dispatchEvent('click');
    await page.waitForTimeout(wait);
  };
  const shot = async (n) => {
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${out}/${tag}-${n}-${W}.png` });
    console.log(n, JSON.stringify(await page.evaluate(() => {
      const root = document.querySelector('.town-map:not([hidden])')?.offsetParent ? '.town-map' : '.travel-map';
      const vis = (e) => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none';
      const board = document.querySelector(`${root} .tm-board, ${root} .tw-board`)?.getBoundingClientRect();
      const small = [...document.querySelectorAll(`${root} button`)].filter((b) => vis(b)).filter((b) => { const r = b.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map((b) => b.className);
      const words = [...document.querySelectorAll(`${root} .tm-label, ${root} .tw-label:not(.tw-ruler), ${root} .map-you`)].filter(vis).map((e) => ({ t: e.textContent, r: e.getBoundingClientRect() })).filter(({ r }) => r.width && board && r.right > board.left && r.left < board.right && r.bottom > board.top && r.top < board.bottom);
      const over = [], cut = [];
      words.forEach((a, i) => {
        if (a.r.left < board.left - 1 || a.r.right > board.right + 1 || a.r.top < board.top - 1 || a.r.bottom > board.bottom + 1) cut.push(a.t);
        words.slice(i + 1).forEach((b) => { if (a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1) over.push(`${a.t} x ${b.t}`); });
      });
      const hidden = [...document.querySelectorAll(`${root} .tm-label`)].filter((e) => getComputedStyle(e).visibility === 'hidden').map((e) => e.textContent);
      return { root, board: board && [Math.round(board.width), Math.round(board.height)], small, words: words.map((x) => x.t), over, cut, hidden };
    })));
  };
  const worlds = 'button[title*="Worlds"], button[aria-label*="Worlds"], button:has-text("Worlds")';
  await tap(worlds, 1200);
  await shot(open ? 'world-open' : 'world-fresh');
  await tap(open ? '.travel-map .tm-pin.pin-lakeside' : '.travel-map .tm-pin.pin-dungeon');
  await shot(open ? 'world-pick' : 'world-locked');
  if (open || tag !== 'before') {
    await page.evaluate(() => { window.__ph3d.panels?.close?.(); return window.__ph3d.places.square()?.enter('tavern'); });
    await page.waitForTimeout(5000);
    await tap(worlds, 1500);
    await shot(open ? 'town-open' : 'town-fresh');
  }
  console.log('errors', errors.join(' | ').slice(0, 400));
  await ctx.close();
}
await run(false);
await run(true);
await browser.close();
