// Artist RG2 KEEPSAKES 9 DEC: the six regulars' keepsakes in the real tavern (412x915, real touch), Hob's hearts over his head, the Book
// Regulars page + Hob's story sheet, and the pour gauge hiding under an open Book.
// Usage: node e2e/tools/keepsakes-9dec.mjs <out dir> [port]   (needs `npx vite --port <port> --strictPort` in client/)
import fs from 'node:fs';
import { chromium } from 'playwright';
const out = process.argv[2] ?? 'docs/art-sheets/keepsakes-9dec/game';
const port = process.argv[3] ?? '5387';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0`);
await page.waitForTimeout(3000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(800);
}
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await page.waitForTimeout(3000);
const report = {};
// The six keepsakes: barrel + basket on the floor by the avatar, the lamp on a free bar piece, the three wall pieces on the back wall,
// plus Hob at 5 hearts with his whole story told (the Book sheet).
report.placed = await page.evaluate(async () => {
  const { snapToWallSpot, getFurnitureType, wallBands } = await import('/@fs/C:/Users/ajren/PIXEL-HOTEL/shared/src/index.ts');
  const api = window.__ph3d.api;
  const s = api.state;
  const shop = s.rooms.find((r) => r.kind === 'shop');
  const inShop = s.items.filter((i) => i.roomId === shop.id);
  const busy = new Set(inShop.map((i) => i.onItemUid).filter((u) => u != null));
  const bar = inShop.find((i) => i.typeId === 'bar' && !busy.has(i.uid));
  const me = window.__ph3d.me.pos;
  let uid = Math.max(...s.items.map((i) => i.uid)) + 1;
  const base = { ownerId: bar.ownerId, roomId: shop.id, facing: 'down' };
  const cx = Math.floor(me.x / 32) * 32 + 16, cy = Math.floor(me.y / 32) * 32 + 32;
  const add = [
    { ...base, uid: uid++, typeId: 'keepsake_flour_barrel', x: cx - 64, y: cy - 32 },
    { ...base, uid: uid++, typeId: 'keepsake_washing_basket', x: cx + 64, y: cy - 32 },
    { ...base, uid: uid++, typeId: 'keepsake_work_lamp', x: bar.x, y: bar.y, onItemUid: bar.uid },
  ];
  // The main room's back wall (the lowest band; the kitchen annex band sits above it), by the avatar's column.
  const band = wallBands(shop).sort((a, b) => b.y - a.y)[0];
  const mid = Math.min(Math.max(me.x, band.x + 110), band.x + band.w - 110);
  for (const [id, dx] of [['keepsake_lucky_net', -60], ['keepsake_mine_lantern', 20], ['keepsake_herb_posy', 76]]) {
    const p = snapToWallSpot(shop, getFurnitureType(id), mid + dx, band.y + band.h);
    add.push({ ...base, uid: uid++, typeId: id, x: p.x, y: p.y });
  }
  const seen = { ...s.player.seen, 'regular:hob_wicket': { count: 30, firstSeenAt: 1 }, 'regular_story:hob_wicket': { count: 5, firstSeenAt: 1 }, 'regular:maudie_fenn': { count: 4, firstSeenAt: 1 }, 'regular_story:maudie_fenn': { count: 2, firstSeenAt: 1 } };
  api.commit({ ...s, player: { ...s.player, seen }, items: [...s.items, ...add] });
  return add.map((a) => `${a.typeId}@${a.x},${a.y}`);
});
await page.waitForTimeout(1500);
await page.reload();
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await page.waitForTimeout(6000);
await page.screenshot({ path: `${out}/1-tavern-keepsakes.png` });
report.stats = await page.evaluate(() => { const r = window.__ph3d.renderer?.info?.render; return r ? { calls: r.calls, tris: r.triangles } : null; });

// Hob walks in: hearts over his head.
report.seat = await page.evaluate(() => {
  const api = window.__ph3d.api;
  const s = api.state;
  const t = s.tavern;
  const seatItem = s.items.find((i) => i.roomId === t.roomId && /stool|bench|chair/.test(i.typeId) && !t.guests.some((g) => g.seat?.uid === i.uid));
  const me = window.__ph3d.me.pos;
  const seen = { ...s.player.seen, 'regular:hob_wicket': { count: 12, firstSeenAt: 1 }, 'regular_story:hob_wicket': { count: 2, firstSeenAt: 1 } };
  const g = {
    id: -9001, kind: 'browser', look: s.look, x: me.x + 40, y: me.y + 20, facing: 'up', path: [], speed: 72, phase: 'enter', groupId: -9001,
    seat: { uid: seatItem.uid, index: 0 }, seated: false, tolerance: 2, waitMs: 0, order: null, patienceMs: 120000, warned: false, talkInMs: 9000, sipInMs: 0, reaction: null, regular: 'hob_wicket',
  };
  api.commit({ ...s, player: { ...s.player, seen }, tavern: { ...t, serveQueue: [], guests: [g] } });
  return seatItem.typeId;
});
await page.waitForTimeout(1300);
await page.screenshot({ path: `${out}/2-hob-hearts.png` });
report.tag = await page.evaluate(() => { const t = document.querySelector('.regular-tag'); if (!t) return null; const r = t.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, full: t.querySelectorAll('.regular-heart.full').length, shown: t.querySelector('.regular-hearts')?.style.display !== 'none' }; });
if (report.tag) {
  const r = report.tag;
  await page.screenshot({ path: `${out}/2b-hob-tag-zoom.png`, clip: { x: Math.max(0, r.x - 20), y: Math.max(0, r.y - 20), width: Math.min(412, r.w + 40), height: r.h + 40 } });
}

// The pour gauge vs the Book: show the gauge, then open the Book.
report.gaugeBefore = await page.evaluate(() => { const b = document.querySelector('.pour3d'); if (!b) return null; b.hidden = false; b.style.left = '206px'; b.style.top = '600px'; return getComputedStyle(b).display; });
const tapSel = async (sel) => {
  const p = await page.evaluate((sel) => { const b = document.querySelector(sel); if (!b) return null; b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = b.getBoundingClientRect(); return r.width > 0 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; }, sel);
  if (p) await page.touchscreen.tap(p.x, p.y);
  await page.waitForTimeout(900);
  return !!p;
};
report.menu = await tapSel('.gm3d-btn');
report.book = await tapSel('.gm3d-tile[data-tile="book"]');
report.gaugeWithBook = await page.evaluate(() => { const b = document.querySelector('.pour3d'); return b ? { hidden: b.hidden, display: getComputedStyle(b).display } : null; });
// The CSS alone (the code may hide it too): force it shown under the open Book; it must still not draw.
report.gaugeForcedWithBook = await page.evaluate(() => { const b = document.querySelector('.pour3d'); if (!b) return null; b.hidden = false; const d = getComputedStyle(b).display; b.hidden = true; return d; });
report.regularsTab = await tapSel('.tab-btn[aria-label="Regulars"]');
await page.screenshot({ path: `${out}/3-book-regulars.png` });
report.hob = await tapSel('.book-regular:not(.unseen)');
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/4-book-hob-story.png` });
await page.evaluate(() => { const s = document.querySelector('.regular-story'); s?.scrollIntoView({ block: 'center' }); });
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/5-book-hob-story-scrolled.png` });
report.stories = await page.evaluate(() => document.querySelectorAll('.regular-story').length);
report.errors = errors;
console.log(JSON.stringify(report, null, 1));
await browser.close();
