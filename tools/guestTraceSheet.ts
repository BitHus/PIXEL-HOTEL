// GW-1 (13 Dec): a top-down sheet of tavern guests at the door, frame by frame (rules only, no browser).
// `npx tsx tools/guestTraceSheet.ts <out.png> [seed] [label]` draws the busy new-game tavern from the first moment a pair or group arrives:
// floor cells (blocked = dark), each guest as a circle of the body width (24 px), red rings where two bodies overlap.
import sharp from 'sharp';
import { SHOP_TICK_MS } from '../shared/src/config.ts';
import { stepTavern } from '../shared/src/guests.ts';
import { applyChange } from '../shared/src/ledger.ts';
import { createNewPlayer } from '../shared/src/newPlayer.ts';
import { seededRng } from '../shared/src/rng.ts';
import { doorX, doorY } from '../shared/src/room.ts';
import { refillTaps, serveAll, tavernWorld, tidy } from '../shared/src/tavernTest.ts';
import type { Guest } from '../shared/src/tavern.ts';

const BODY = 24;
const [out = 'sheet.png', seedArg = '1', label = ''] = process.argv.slice(2);
let s = applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { root_ale: 300, glowcap_tonic: 300 } }, 0)!;
s = { ...s, tavern: { ...s.tavern, renown: 400 } };
const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
const rng = seededRng(Number(seedArg));
const frames: { t: number; guests: Guest[] }[] = [];
let start = -1;
for (let t = SHOP_TICK_MS; t <= 30 * 60_000 && frames.length < 8; t += SHOP_TICK_MS) {
  const before = new Set(s.tavern.guests.map((g) => g.id));
  s = stepTavern(s, { ...tavernWorld(s, true), doorLine: true }, SHOP_TICK_MS, rng, t).state;
  if (t % 3000 === 0) s = tidy(serveAll(refillTaps(s, t), seededRng(t)), t);
  if (start < 0 && s.tavern.guests.filter((g) => !before.has(g.id)).length >= 3) start = t;
  if (start >= 0 && (t - start) % 1200 === 0) frames.push({ t, guests: s.tavern.guests.map((g) => ({ ...g })) });
}
const grid = tavernWorld(s, true).grid;
const dx = doorX(room);
const dy = doorY(room);
const view = { x: dx - 176, y: dy - 256, w: 352, h: 352 };
const K = 1.4;
const FW = view.w * K;
const FH = view.h * K;
const COLS = 4;
const colorOf = (id: number): string => ['#e43b44', '#feae34', '#63c74d', '#0099db', '#b55088', '#f77622', '#2ce8f5', '#ead4aa'][Math.abs(id) % 8]!;
const parts: string[] = [];
frames.forEach((f, i) => {
  const ox = (i % COLS) * (FW + 12) + 12;
  const oy = Math.floor(i / COLS) * (FH + 40) + 56;
  const X = (x: number): number => ox + (x - view.x) * K;
  const Y = (y: number): number => oy + (y - view.y) * K;
  parts.push(`<rect x="${ox}" y="${oy}" width="${FW}" height="${FH}" fill="#3a2a22"/>`);
  for (let r = 0; r < grid.rows; r++)
    for (let c = 0; c < grid.cols; c++) {
      const x = c * grid.cell;
      const y = r * grid.cell;
      if (x + grid.cell <= view.x || x >= view.x + view.w || y + grid.cell <= view.y || y >= view.y + view.h) continue;
      const free = !grid.blocked[r * grid.cols + c];
      parts.push(`<rect x="${X(Math.max(x, view.x))}" y="${Y(Math.max(y, view.y))}" width="${(Math.min(x + grid.cell, view.x + view.w) - Math.max(x, view.x)) * K - 1}" height="${(Math.min(y + grid.cell, view.y + view.h) - Math.max(y, view.y)) * K - 1}" fill="${free ? '#8f563b' : '#262b44'}"/>`);
    }
  // The doorway (2 cells) and the outside strip.
  parts.push(`<rect x="${X(dx - 32)}" y="${Y(dy)}" width="${64 * K}" height="${Math.max(0, view.y + view.h - dy) * K}" fill="#5a6988" opacity="0.6"/>`);
  const bad = new Set<number>();
  const gs = f.guests.filter((g) => !g.seated);
  for (let a = 0; a < gs.length; a++)
    for (let b = a + 1; b < gs.length; b++)
      if (Math.hypot(gs[a]!.x - gs[b]!.x, gs[a]!.y - gs[b]!.y) < BODY) {
        bad.add(gs[a]!.id);
        bad.add(gs[b]!.id);
      }
  for (const g of f.guests) {
    parts.push(`<circle cx="${X(g.x)}" cy="${Y(g.y)}" r="${(BODY / 2) * K}" fill="${colorOf(g.id)}" opacity="${g.seated ? 0.45 : 0.85}" stroke="${bad.has(g.id) ? '#ff0044' : '#181425'}" stroke-width="${bad.has(g.id) ? 4 : 1.5}"/>`);
    parts.push(`<text x="${X(g.x)}" y="${Y(g.y) + 4}" font-size="11" font-family="sans-serif" text-anchor="middle" fill="#181425">${-g.id}</text>`);
  }
  parts.push(`<text x="${ox}" y="${oy + FH + 18}" font-size="15" font-family="sans-serif" fill="#ead4aa">t + ${((f.t - start) / 1000).toFixed(1)} s${bad.size ? '  OVERLAP' : ''}</text>`);
});
const W = COLS * (FW + 12) + 12;
const H = Math.ceil(frames.length / COLS) * (FH + 40) + 64;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#181425"/><text x="12" y="34" font-size="22" font-family="sans-serif" fill="#ead4aa">GW-1 tavern door, seed ${seedArg}: ${label} (circle = a body, 24 px; red ring = overlap)</text>${parts.join('')}</svg>`;
await sharp(Buffer.from(svg)).png().toFile(out);
console.log(`wrote ${out}: ${frames.length} frames from t ${(start / 1000).toFixed(1)} s`);
