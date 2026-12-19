// TAVERN 19 DEC B: B5 blocks (a regular notices a rare block in the tavern) + B8 (a served regular names the order that waited most).
// node e2e/tools/tavern19b-check.mjs <port> <outdir> <width> <height>   (dev server: npx vite --port <port> --strictPort in client/).
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5391', out = 'docs/art-sheets/tavern-19dec-b', w = '412', h = '915'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0`);
await page.waitForTimeout(4000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.click().catch(() => {});
  await page.waitForTimeout(900);
}
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await page.waitForTimeout(3000);
const bubbles = () => page.evaluate(() => [...document.querySelectorAll('[class*="bubble"], [class*="speech"]')].map((e) => e.textContent?.trim()).filter(Boolean).slice(0, 6));

// B5: Hob (3 visits) walks in; a Glass block stands in a tavern corner.
const placed = await page.evaluate(() => {
  const api = window.__ph3d.api;
  const s = api.state;
  const t = s.tavern;
  const room = s.rooms.find((r) => r.id === t.roomId);
  const seatItem = s.items.find((i) => i.roomId === t.roomId && /stool|bench|chair/.test(i.typeId));
  const me = window.__ph3d.me.pos;
  const seen = { ...s.player.seen, 'regular:hob_wicket': { count: 3, firstSeenAt: 1 }, 'served:root_ale': { count: 5, firstSeenAt: 1 } };
  const cell = `${Math.floor(me.x / 32) + 2},${Math.floor(me.y / 32)}`;
  const rooms = s.rooms.map((r) => (r.id === room.id ? { ...r, blocks: { ...r.blocks, [cell]: [{ id: 'glass', hits: 0, hitAt: 0 }] } } : r));
  const g = { id: -901, kind: 'browser', look: s.look, x: me.x + 40, y: me.y + 20, facing: 'up', path: [], speed: 72, phase: 'enter', groupId: -901,
    seat: { uid: seatItem.uid, index: 0 }, seated: false, tolerance: 2, waitMs: 0, order: null, patienceMs: 120000, warned: false, talkInMs: 9000, sipInMs: 0, reaction: null, regular: 'hob_wicket' };
  api.commit({ ...s, rooms, look: { ...s.look, hat: '' }, player: { ...s.player, seen }, tavern: { ...t, serveQueue: [], guests: [g] } });
  return cell;
});
let said = [];
for (let i = 0; i < 120; i++) {
  await page.waitForTimeout(150);
  if (await page.evaluate(() => Object.keys(window.__ph3d.api.state.player.seen).some((k) => k.startsWith('block_noted')))) break;
}
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/b5-block-${w}.png` });
const b5 = { placed, said, noted: await page.evaluate(() => Object.keys(window.__ph3d.api.state.player.seen).filter((k) => k.startsWith('block_noted'))) };

await page.waitForTimeout(5000);
// B8: Hob eating at a seat; two table guests waiting on root ale, both called out.
await page.evaluate(() => {
  const api = window.__ph3d.api;
  const s = api.state;
  const t = s.tavern;
  const seats = s.items.filter((i) => i.roomId === t.roomId && /stool|bench|chair/.test(i.typeId)).slice(0, 3);
  const base = (id, seat, p) => ({ id, kind: 'browser', look: s.look, x: seat.x, y: seat.y, facing: 'up', path: [], speed: 72, phase: 'order', groupId: id,
    seat: { uid: seat.uid, index: 0 }, seated: true, tolerance: 2, waitMs: 60000, order: { item: 'root_ale', price: 5, coins: 5 }, patienceMs: 40000, warned: true, talkInMs: 90000, sipInMs: 90000, reaction: null, ...p });
  const hob = t.guests.find((x) => x.regular === 'hob_wicket');
  const free = seats.filter((k) => k.uid !== hob?.seat?.uid);
  const guests = [{ ...hob, phase: 'eat', waitMs: 60000, sipInMs: 90000, talkInMs: 90000, order: { item: 'root_ale', price: 5, coins: 5 } }, base(-912, free[0], { patienceMs: 50000 }), base(-913, free[1 % free.length], { patienceMs: 30000 })];
  api.commit({ ...s, tavern: { ...t, serveQueue: [], guests, nextGuestInMs: 600000 } });
});
said = [];
for (let i = 0; i < 60; i++) {
  await page.waitForTimeout(150);
  if (await page.evaluate(() => window.__ph3d.api.state.tavern.guests.some((g) => g.hinted))) break;
}
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/b8-hint-${w}.png` });
const b8 = { said, marks: await page.evaluate(() => window.__ph3d.api.state.tavern.guests.map((g) => ({ id: g.id, hinted: g.hinted ?? false, pointedAt: g.pointedAt ?? false }))) };
console.log(JSON.stringify({ b5, b8, errors: errors.slice(0, 5) }, null, 1));
await browser.close();
