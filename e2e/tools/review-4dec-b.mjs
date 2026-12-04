// REVIEW 4 DEC, part B: serving (orders strip, pour gauge, tray), Menu and every Menu panel, bag, catalog hub, Worlds. node e2e/tools/review-4dec-b.mjs
import { boot, buttons, launch, snap } from './review-4dec-lib.mjs';
const b = await launch();
const { page, errors, ctx } = await boot(b, {});
const esc = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(400); };
// close the letter if it opens things; wait for the first orders
await page.waitForTimeout(9000);
const chip = page.locator('#ui .orders-chip').first();
if (await chip.count()) {
  await chip.tap().catch(() => {});
  await page.waitForTimeout(4500);
  await snap(page, '04-serve-at-taps');
  // press and hold in the middle of the room: the pour gauge
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 206, y: 520 }] });
  await page.waitForTimeout(650);
  await snap(page, '05-pour-gauge', 0);
  await page.waitForTimeout(300);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await snap(page, '06-pour-result', 250);
  await snap(page, '07-tray', 1500);
  const c2 = page.locator('#ui .orders-chip').first();
  if (await c2.count()) await c2.tap().catch(() => {});
  await snap(page, '08-carry', 2500);
  await snap(page, '09-served-pay', 3500);
}
console.log(JSON.stringify(await buttons(page)));
// Menu
await page.locator('#ui .gm3d-btn').first().tap();
await snap(page, '10-menu');
const tiles = await page.evaluate(() => [...document.querySelectorAll('#ui .gm3d-tile')].map((t) => t.getAttribute('aria-label')));
console.log('tiles', JSON.stringify(tiles));
await esc();
let n = 11;
for (const want of ['Settings', 'Book', 'Quests', 'Skills', 'Tavern', 'Renown', 'Emotes', 'Help', 'Board', 'Bests']) {
  await page.locator('#ui .gm3d-btn').first().tap().catch(() => {});
  await page.waitForTimeout(350);
  const t = page.locator(`#ui .gm3d-tile[aria-label^="${want}"]`).first();
  if (await t.count()) { await t.tap().catch(() => {}); await snap(page, `${n++}-panel-${want.toLowerCase()}`, 800); }
  await esc(); await esc();
}
// Bag drawer
await page.locator('#ui .hotbar-bag').first().tap();
await snap(page, '20-bag-drawer', 700);
const cell = page.locator('#ui .inv3d-cell').first();
if (await cell.count()) { await cell.tap().catch(() => {}); await snap(page, '21-bag-item-info', 500); }
await esc(); await esc();
// Catalog hub + a sub page + an item picked
await page.locator('#ui button[aria-label^="Catalog"], #ui button[title^="Catalog"]').first().tap();
await snap(page, '22-catalog-hub', 900);
console.log('hub', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('#ui .panel:not([hidden]) button')].filter((x) => x.offsetParent).map((x) => (x.getAttribute('aria-label') || x.textContent || '').trim().slice(0, 28) + '|' + x.className.slice(0, 20)).slice(0, 30))));
const furn = page.locator('#ui button:visible').filter({ hasText: /^Furniture/ }).first();
if (await furn.count()) { await furn.tap(); await snap(page, '23-catalog-furniture', 700); }
const seats = page.locator('#ui button:visible').filter({ hasText: /Seats/ }).first();
if (await seats.count()) { await seats.tap(); await snap(page, '24-catalog-seats', 700);
  const it = page.locator('#ui .panel:not([hidden]) .hub-item, #ui .panel:not([hidden]) .cat-card, #ui .panel:not([hidden]) [class*="card"]').first();
  if (await it.count()) { await it.tap().catch(() => {}); await snap(page, '25-catalog-item-picked', 500); } }
await esc(); await esc(); await esc(); await esc();
// Worlds
await page.locator('#ui button[aria-label^="Worlds"], #ui button[title^="Worlds"]').first().tap();
await snap(page, '26-worlds-map', 900);
console.log('worlds', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('#ui button')].filter((x) => x.offsetParent && x.closest('.travel-map, .panel')).map((x) => (x.getAttribute('aria-label') || x.textContent || '').trim().slice(0, 30) + '|' + x.className.slice(0, 20)).slice(0, 40))));
await esc();
// Build mode
await page.locator('#ui button[aria-label^="Build"], #ui button[title^="Build"]').first().tap();
await snap(page, '27-build-mode', 900);
console.log('errors', errors.slice(0, 5));
await b.close();
