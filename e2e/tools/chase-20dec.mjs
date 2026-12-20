// RB10 CHASE + RB11 TREASURE (20 Dec): a new game (staging off), the Sevenfold chased from the Book's Jewels tab (have / need on the
// sheet), one crystal more = the chase toast, 'Show on my card' (Player.treasure), and the Sevenfold on a Jewel Plinth in the tavern.
// Usage: node e2e/tools/chase-20dec.mjs <outPrefix> [port] [width] [height]
import { chromium } from 'playwright';
const out = process.argv[2];
const port = process.argv[3] ?? '5391';
const W = Number(process.argv[4] ?? 412), H = Number(process.argv[5] ?? 915);
const url = `http://localhost:${port}/three.html?notitle&e2e&square=0&stage=0`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(url);
await page.waitForTimeout(3000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if ((await nm.count()) && (await nm.isVisible())) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(800);
}
await page.waitForTimeout(6000);
// The bag: a Sevenfold (for the plinth), a Moonwell, a Cinderheart, 14 crystal; a plinth placed near the avatar with the Sevenfold on it.
const res = await page.evaluate(async () => {
  const a = window.__ph3d.api;
  const st = a.state;
  const room = st.rooms.find((r) => r.id === st.tavern.roomId);
  st.player.materials = { ...st.player.materials, sevenfold: 1, moonwell: 1, cinderheart: 1, crystal: 14 };
  st.player.seen = { ...st.player.seen, sevenfold: { count: 1, firstSeenAt: 1 }, cinderheart: { count: 1, firstSeenAt: 1 } };
  const uid = st.nextUid++;
  st.items.push({ uid, typeId: 'jewel_plinth', ownerId: st.player.id, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null });
  const me = window.__ph3d.me.c.root.position;
  const spots = [];
  for (let yy = 16; yy <= room.h; yy += 16) for (let xx = 16; xx < room.w; xx += 16) spots.push([xx, yy]);
  const cx = me.x * 32, cz = me.z * 32;
  spots.sort((p, q) => Math.hypot(p[0] - cx - 64, p[1] - cz + 48) - Math.hypot(q[0] - cx - 64, q[1] - cz + 48));
  let ok = false;
  for (const [xx, yy] of spots) { ok = (await a.placeItem(uid, { center: { x: xx, y: yy }, facing: 'down', snap: true }).catch(() => null)) !== null; if (ok) break; }
  const shown = await a.setShown(uid, 0, 'sevenfold');
  const treasure = await a.setTreasure('sevenfold'); // held on the plinth
  const refused = await a.setTreasure('hearthstar'); // not held
  localStorage.setItem('pixel-hotel.chase', 'sevenfold');
  a.save?.();
  a.flushSave?.();
  return [`placed ${ok}`, `sevenfold on plinth ${shown ? 'ok' : 'NO'}`, `treasure ${treasure} (${a.state.player.treasure})`, `hearthstar refused ${refused === false}`];
});
console.log(res.join(' | '));
await page.waitForTimeout(800);
await page.goto(url);
await page.waitForTimeout(3000);
for (const sel of ['button:has-text("Continue")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(800);
}
await page.waitForTimeout(6000);
await page.screenshot({ path: `${out}-plinth.png` });
// One more crystal: the next bag refresh says the chase line (one toast).
await page.evaluate(async () => {
  const a = window.__ph3d.api;
  a.state.player.materials.crystal = 15;
  await window.__ph3d.inventory.refresh?.();
});
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}-toast.png` });
console.log('toast', await page.evaluate(() => [...document.querySelectorAll('.toast, [class*="toast"]')].map((t) => t.textContent).filter(Boolean).join(' / ')));
await page.waitForTimeout(3500);
// The Book: Menu -> Book -> Jewels -> the Sevenfold card.
const menu = page.locator('button[aria-label="Menu"], button:has-text("Menu")').first();
if (await menu.count()) await menu.dispatchEvent('click');
await page.waitForTimeout(600);
const bookTile = page.locator('button:has-text("Book")').first();
if (await bookTile.count()) await bookTile.dispatchEvent('click');
await page.waitForTimeout(900);
const jewels = page.locator('.book-panel button:has-text("Jewels"), .book-panel [role="tab"]:has-text("Jewels")').first();
if (await jewels.count()) await jewels.dispatchEvent('click');
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}-book.png` });
const card = page.locator('.book-jewel:has-text("Sevenfold")').first();
if (await card.count()) await card.dispatchEvent('click');
await page.waitForTimeout(600);
await page.locator('.book-sheet').first().evaluate((s) => { s.scrollTop = s.scrollHeight; }).catch(() => {});
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}-sheet.png` });
console.log('sheet', await page.evaluate(() => document.querySelector('.book-sheet')?.innerText.replace(/\n+/g, ' | ')));
if (errors.length) console.log('errors', errors.slice(0, 3).join(' | '));
await browser.close();
