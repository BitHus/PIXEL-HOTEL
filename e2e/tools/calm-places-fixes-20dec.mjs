// CALM PLACES 20 DEC tester-B fixes look: the held item's plate (fades, never over order cards), the land deed card + event pennant, the
// world map's picked place not listed twice. node e2e/tools/calm-places-fixes-20dec.mjs <port> <outdir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5481', out = 'docs/art-sheets/calm-places-20dec'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 412, height: 720 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
await page.waitForTimeout(4000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
await page.locator('button:has-text("Open my tavern")').first().click().catch(() => {});
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await page.waitForTimeout(8000);
const res = {};
// 1. The plate: shown fresh, faded after 3 s; hidden while an order card is up.
const plate = () => page.evaluate(() => {
  const p = document.querySelector('#ui .hotbar .hotbar-name');
  return p ? { hidden: p.hidden, vis: getComputedStyle(p).visibility, op: getComputedStyle(p).opacity, text: p.textContent } : null;
});
await page.locator('.inv3d-handle').first().dispatchEvent('click');
await page.waitForTimeout(900);
const cell = page.locator('.inv3d-grid .inv3d-cell').first();
if (await cell.count()) await cell.dispatchEvent('click');
await page.waitForTimeout(500);
await page.keyboard.press('Escape');
await page.waitForTimeout(600);
const slot = page.locator('#ui .hotbar .slot:not(.is-empty)').first();
if (await slot.count()) { await slot.dispatchEvent('click'); await page.waitForTimeout(300); await slot.dispatchEvent('click'); }
await page.waitForTimeout(400);
res.plateNow = await plate();
await page.screenshot({ path: `${out}/fix-plate-now-412x720.png` });
await page.waitForTimeout(3500);
res.plateLater = await plate();
res.orderChips = await page.evaluate(() => document.querySelectorAll('.orders-strip .orders-chip').length);

// 2. The world map: the picked pin's row is out of the list.
const worlds = page.locator('#ui button[aria-label*="Worlds" i]').first();
if (await worlds.count()) await worlds.dispatchEvent('click');
await page.waitForTimeout(1200);
const world = page.locator('button:visible:has-text("World")').first();
if (await world.count()) await world.dispatchEvent('click');
await page.waitForTimeout(600);
const sq = page.locator('.tm-pin.pin-square').first();
if (await sq.count()) await sq.dispatchEvent('click');
await page.waitForTimeout(600);
res.mapRows = await page.evaluate(() => [...document.querySelectorAll('.tm-row')].filter((r) => r.offsetParent !== null).map((r) => r.querySelector('.tm-row-name')?.textContent));
res.pick = await page.evaluate(() => document.querySelector('.tm-pick-name')?.textContent);
await page.screenshot({ path: `${out}/fix-map-412x720.png` });
await page.keyboard.press('Escape');
await page.waitForTimeout(600);
// 3. The land, first visit: the deed card, then the pennant (never both).
await page.evaluate(() => void window.__ph3d.realm.askEnter());
const seen = [];
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(500);
  const s = await page.evaluate(() => {
    const vis = (e) => !!e && !e.hidden && getComputedStyle(e).display !== 'none';
    return { deed: vis(document.querySelector('.deed3d.deed3d-on')), pennant: vis(document.querySelector('.evp3d')), text: document.querySelector('.evp3d')?.textContent ?? '' };
  });
  seen.push(`${s.deed ? 'D' : '-'}${s.pennant ? 'P' : '-'}`);
  if (s.deed && i % 4 === 0) await page.screenshot({ path: `${out}/fix-land-deed-412x720.png` });
  if (s.pennant && !s.deed) await page.screenshot({ path: `${out}/fix-land-pennant-412x720.png` });
}
// The CSS alone, when no real pick happened: a plate as ui/hotbar.ts writes it, with and without an order card up.
res.plateCssLand = await page.evaluate(async () => {
  // A new save keeps the hotbar hidden in its first minutes (staged): shown here for the check only.
  const hb = document.querySelector('#ui .hotbar');
  if (hb) hb.style.setProperty('display', 'flex', 'important');
  const p = hb?.querySelector('.hotbar-name');
  if (!p) return null;
  p.hidden = false;
  p.textContent = 'Turnip seeds x2';
  p.classList.remove('fresh');
  void p.offsetWidth;
  p.classList.add('fresh');
  const withCards = getComputedStyle(p).visibility;
  const strip = document.querySelector('.orders-strip');
  const keep = strip?.parentElement;
  strip?.remove();
  p.classList.remove('fresh');
  void p.offsetWidth;
  p.classList.add('fresh');
  const noCards = getComputedStyle(p).visibility;
  await new Promise((r) => setTimeout(r, 3300));
  const later = `${getComputedStyle(p).visibility} ${getComputedStyle(p).opacity} anims=${p.getAnimations().map((a) => a.animationName + ':' + a.playState).join(',')} name=${getComputedStyle(p).animationName} disp=${getComputedStyle(p.parentElement).display}`;
  if (strip && keep) keep.append(strip);
  p.hidden = true;
  hb.style.removeProperty('display');
  return { withCards, noCards, later };
});
res.hotbars = await page.evaluate(() => [...document.querySelectorAll('.hotbar')].map((h) => `${h.className} ${getComputedStyle(h).display} plate=${!!h.querySelector('.hotbar-name')}`));
res.landTimeline = seen.join(' ');
res.errors = errors.slice(0, 3);
console.log(JSON.stringify(res, null, 1));
await b.close();
