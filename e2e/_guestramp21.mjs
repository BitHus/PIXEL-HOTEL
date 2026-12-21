// GUEST RAMP 21 Dec (packages A + C), one short look at 360x780: a new game, the first guests by the state hook, a screenshot when the first
// guest walks up (grow-in) and once seated; then hotel and back while a guest walks up (settleOnEnter: nobody outside after entering).
// Usage: dev server first, then  node e2e/_guestramp21.mjs [port=5391]. Output: docs/art-sheets/guestramp21/*.png + log.json.
import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import fs from 'fs';

const PORT = process.argv[2] ?? '5391';
const OUT = fileURLToPath(new URL('../docs/art-sheets/guestramp21/', import.meta.url));
fs.mkdirSync(OUT, { recursive: true });
const W = 360, H = 780;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
await ctx.routeWebSocket(/.*/, (ws) => ws.close());
await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror ' + String(e).slice(0, 300)));
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name) => page.screenshot({ path: `${OUT}${name}.png`, scale: 'css' });
await page.goto(`http://127.0.0.1:${PORT}/three.html?e2e`);
const nameBox = page.getByLabel('Display name');
await nameBox.waitFor({ timeout: 60000 }).catch(() => undefined);
if (await nameBox.count()) {
  await nameBox.fill('Tess');
  for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().tap().catch(() => undefined); await wait(800); }
}
await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
const guests = () => page.evaluate(() => { const a = window.__ph3d.api; const t = a.state.tavern; const room = a.state.rooms.find((r) => r.id === t.roomId); return { inMs: Math.round(t.nextGuestInMs), here: a.state.currentRoomId === t.roomId, roomH: room ? room.h : 0, g: t.guests.map((g) => ({ id: g.id, phase: g.phase, y: Math.round(g.y), path: g.path.length })) }; });
const log = [];
let maxGuests = 0, shotWalk = false, shotSeat = false;
for (let s = 0; s < 75; s++) {
  const x = await guests();
  log.push({ s, ...x });
  maxGuests = Math.max(maxGuests, x.g.length);
  if (!shotWalk && x.g.some((g) => g.phase === 'enter')) { await shot('01-walks-up'); shotWalk = true; }
  if (!shotSeat && x.g.some((g) => g.phase === 'order' || g.phase === 'settle')) { await shot('02-seated'); shotSeat = true; }
  await wait(1000);
}
// Leave for the hotel and come back while the clock is about to let someone in: nobody stands outside after entering.
const back = await page.evaluate(async () => {
  const a = window.__ph3d.api;
  const p = a.state.player;
  await a.enterRoom(p.hotelRoomId ?? a.state.rooms.find((r) => r.kind === 'hotel').id);
  const t0 = Date.now();
  while (Date.now() - t0 < 40000 && !a.state.tavern.guests.some((g) => g.phase === 'enter')) await new Promise((r) => setTimeout(r, 250));
  const before = a.state.tavern.guests.map((g) => ({ id: g.id, phase: g.phase, y: Math.round(g.y) }));
  await a.enterRoom(p.shopRoomId);
  const after = a.state.tavern.guests.map((g) => ({ id: g.id, phase: g.phase, y: Math.round(g.y), path: g.path.length }));
  return { before, after, inMs: a.state.tavern.nextGuestInMs };
});
await wait(2500);
await shot('03-back-in');
fs.writeFileSync(`${OUT}log.json`, JSON.stringify({ maxGuests, back, errors, log }, null, 1));
console.log(JSON.stringify({ maxGuests, shotWalk, shotSeat, back, errors: errors.slice(0, 5) }));
await b.close();
