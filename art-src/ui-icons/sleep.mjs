// SLEEP emote icon (owner/tester 2 Dec: Sleep used the shrug face). node art-src/ui-icons/sleep.mjs [--live]  (repo root)
// A closed-eyes face with a big floating Z, same family as r4: Endesga colours, 2 px #181425 outline (ring 1 eight-connected, ring 2 four-connected).
import fs from 'fs';
import { PNG } from 'pngjs';
const S = 32;
const H = { ink: '181425', gold: 'feae34', butter: 'fee761', orange: 'f77622', rust: 'be4a2f', sky: '0099db', cyan: '2ce8f5', navy: '124e89', white: 'ffffff', walnut: '733e39' };
const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
const px = new Array(S * S).fill(null);
const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < S && y < S) px[y * S + x] = c; };
// face disc, centre (12, 19), r 10
const cx = 12, cy = 19;
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
  const dx = x + 0.5 - cx - 0.5, dy = y + 0.5 - cy - 0.5, r = Math.hypot(dx, dy);
  if (r > 10) continue;
  const lit = dx + dy;
  set(x, y, lit < -9 ? H.butter : lit > 8 ? H.orange : H.gold);
}
// closed eyes: little downward arcs (ink), rosy cheeks, small round mouth
for (const ex of [8, 15]) { set(ex, 18, H.walnut); set(ex + 1, 19, H.walnut); set(ex + 2, 19, H.walnut); set(ex + 3, 18, H.walnut); }
for (const ex of [6, 17]) { set(ex, 22, H.rust); set(ex + 1, 22, H.rust); set(ex, 23, H.rust); set(ex + 1, 23, H.rust); }
set(11, 24, H.walnut); set(12, 24, H.walnut); set(11, 25, H.walnut); set(12, 25, H.walnut);
// the Z: top bar, diagonal, bottom bar, 3 px strokes, lit cyan on top/left, navy shade underneath
const zx = 18, zy = 3, zs = 10;
for (let i = 0; i < zs; i++) for (let t = 0; t < 3; t++) {
  set(zx + i, zy + t, i < 6 ? H.cyan : H.sky); // top bar
  set(zx + i, zy + zs - 3 + t, H.sky); // bottom bar
}
for (let i = 0; i < zs; i++) { const x = zx + zs - 3 - Math.round((i * (zs - 3)) / (zs - 1)); for (let t = 0; t < 3; t++) set(x + t, zy + i, i < 4 ? H.cyan : H.sky); }
for (let i = 0; i < zs; i++) set(zx + i, zy + zs - 1, H.navy);
set(zx + 1, zy, H.white); set(zx + 2, zy, H.white);
// outline
const A = (p, x, y) => x >= 0 && y >= 0 && x < S && y < S && p[y * S + x];
let cur = px.slice();
for (let r = 0; r < 2; r++) {
  const nb = r === 0 ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const next = cur.slice();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (!cur[y * S + x] && nb.some(([dx, dy]) => A(cur, x + dx, y + dy))) next[y * S + x] = H.ink;
  cur = next;
}
// recentre by the visible box
let x0 = S, y0 = S, x1 = -1, y1 = -1;
cur.forEach((c, i) => { if (c) { const x = i % S, y = Math.floor(i / S); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } });
const ox = Math.round(S / 2 - (x0 + x1 + 1) / 2), oy = Math.round(S / 2 - (y0 + y1 + 1) / 2);
const png = new PNG({ width: S, height: S });
cur.forEach((c, i) => { if (!c) return; const nx = (i % S) + ox, ny = Math.floor(i / S) + oy; if (nx < 0 || ny < 0 || nx >= S || ny >= S) return; png.data.set([...rgb(c), 255], (ny * S + nx) * 4); });
fs.mkdirSync('art-src/ui-icons/r4', { recursive: true });
const buf = PNG.sync.write(png);
fs.writeFileSync('art-src/ui-icons/r4/sleep.png', buf);
if (process.argv.includes('--live')) fs.writeFileSync('client/src/assets/ui/icons/sleep.png', buf);
console.log('box', x0, y0, x1, y1, 'shift', ox, oy);
