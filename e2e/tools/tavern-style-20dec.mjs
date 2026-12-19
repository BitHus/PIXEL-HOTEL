// TAVERN STYLE 20 DEC (BIG-TAV-0 slice B-D shots; copy of tavern-clutter-19dec.mjs) (look tool, not a spec): a fresh save's STARTER tavern (square_shop, apart back rooms) at a phone size:
// arrival, overview and close-ups (kitchen, brewhouse, bar, taps, serving pass, wall items, rugs, door) plus a few yaw turns,
// and a regular walking in so the name tag shows. Prints the room's item list.
// node e2e/tools/tavern-style-20dec.mjs <port> <tag> <w> <h>  -> docs/art-sheets/tavern-style-20dec/<tag>-<w>-*.png
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5471';
const tag = process.argv[3] ?? 'before';
const W = Number(process.argv[4] ?? 412);
const H = Number(process.argv[5] ?? 915);
const out = 'docs/art-sheets/tavern-style-20dec';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(`http://localhost:${port}/three.html?notitle&e2e${process.env.QS ?? ''}`);
await page.waitForTimeout(3500);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(800);
}
await page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop' && window.__ph3d.view.models.size > 5, null, { timeout: 60000 });
await page.waitForTimeout(6000);
const shot = (n) => page.screenshot({ path: `${out}/${tag}-${W}-${n}.png` });
await shot('01-arrival');
const info = await page.evaluate(async () => {
  const g = window.__ph3d;
  const items = await g.api.getItems();
  const room = g.view.room;
  return {
    room: `${room.shape} L${room.level} ${room.w}x${room.h} backRooms=${JSON.stringify(room.backRooms ?? null)} door=${JSON.stringify(room.door ?? null)}`,
    items: items.filter((i) => i.roomId === room.id).map((i) => `${i.uid} ${i.typeId}@${i.x},${i.y} ${i.facing}${i.onItemUid ? ` on#${i.onItemUid}` : ''}`),
  };
});
console.log(info.room);
console.log(info.items.join('\n'));
// MOVES (trial only): [[typeId, x, y, facing], ...] moves the first such piece of the tavern before the close-ups.
const moves = JSON.parse(process.env.MOVES ?? '[]');
if (moves.length) {
  await page.evaluate((moves) => {
    const api = window.__ph3d.api;
    const s = api.state;
    let items = s.items;
    for (const [id, x, y, facing] of moves) {
      const p = items.find((i) => i.roomId === s.tavern.roomId && i.typeId === id);
      items = items.map((i) => (i === p ? { ...i, x, y, facing } : i));
    }
    api.commit({ ...s, items });
    window.__ph3d.view.setItems(items);
  }, moves);
  await page.waitForTimeout(1500);
}
// ADD (look only): [[typeId, x, y, facing], ...] puts extra pieces into the tavern (a copy of an existing item with a new uid, type and spot).
const adds = JSON.parse(process.env.ADD ?? '[]');
if (adds.length) {
  await page.evaluate((adds) => {
    const api = window.__ph3d.api;
    const s = api.state;
    const base = s.items.find((i) => i.roomId === s.tavern.roomId && !i.onItemUid);
    let uid = Math.max(...s.items.map((i) => i.uid)) + 1;
    const extra = adds.map(([typeId, x, y, facing]) => ({ ...base, uid: uid++, typeId, x, y, facing }));
    const items = [...s.items, ...extra];
    api.commit({ ...s, items });
    window.__ph3d.view.setItems(items);
  }, adds);
  await page.waitForTimeout(2000);
}
await page.addStyleTag({ content: '.guide-card,.guide3d,.place-ribbon{display:none!important}' });
await page.evaluate(() => {
  const r = window.__ph3d.rig;
  r.resetYaw();
  r.pan = () => {};
  r.jumpTo = () => {};
  const fr = r.frame.bind(r);
  r.frame = () => r.camera.zoom;
  window.__frame = fr;
});
await page.waitForTimeout(1500);
const look = async (n, x, z, half, yaw = 0) => {
  await page.evaluate(
    ([x, z, half, yaw]) => {
      const g = window.__ph3d;
      const r = g.rig;
      r.resetYaw();
      if (yaw) r.rotate(yaw);
    },
    [x, z, half, yaw],
  );
  await page.waitForTimeout(1600);
  await page.evaluate(
    ([x, z, half]) => {
      const g = window.__ph3d;
      const V = g.stage.scene.position.constructor;
      const pts = [];
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (const y of [0, 1.5]) pts.push(new V(x + dx * half, y, z + dz * half));
      window.__frame(pts, { x: 0, y: 110, w: innerWidth, h: innerHeight - 220 }, 3);
    },
    [x, z, half, yaw],
  );
  await page.waitForTimeout(250);
  await shot(n);
};
const rw = await page.evaluate(() => [window.__ph3d.view.room.w / 32, window.__ph3d.view.room.h / 32]);
console.log('cells', rw);
const plan = JSON.parse(process.env.LOOKS ?? '[]');
await look('02-overview', rw[0] / 2, rw[1] / 2, Math.max(rw[0], rw[1]) / 2);
for (const [n, x, z, half, yaw] of plan) await look(n, x, z, half, yaw ?? 0);
// A regular walks in and sits: the name tag over the head.
await page.evaluate(() => {
  const api = window.__ph3d.api;
  const s = api.state;
  const t = s.tavern;
  const seats = s.items.filter((i) => i.roomId === t.roomId && /chair|stool|bench/.test(i.typeId));
  const mk = (id, seat, regular) => ({ id, kind: 'browser', look: s.look, x: seat.x, y: seat.y, facing: 'up', path: [], speed: 72, phase: 'order', groupId: id,
    seat: { uid: seat.uid, index: 0 }, seated: true, tolerance: 2, waitMs: 0, order: { item: 'root_ale', price: 5, coins: 5 }, patienceMs: 900000, warned: false, talkInMs: 90000, sipInMs: 90000, reaction: null, ...(regular ? { regular } : {}) });
  const seen = { ...s.player.seen, 'regular:hob_wicket': { count: 3, firstSeenAt: 1 } };
  api.commit({ ...s, player: { ...s.player, seen }, tavern: { ...t, serveQueue: [], nextGuestInMs: 600000, guests: [mk(-931, seats[0], 'hob_wicket'), mk(-932, seats[5] ?? seats[1], null)] } });
});
await page.waitForTimeout(1500);
for (const [n, x, z, half] of JSON.parse(process.env.LOOKS2 ?? '[]')) await look(n, x, z, half, 0);
console.log('errors', errs.length, errs.slice(0, 3).join(' / '));
await browser.close();
