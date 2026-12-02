// ROUND 4 currency icons (owner 2 Dec: "the gems and other icons suck"). node art-src/ui-icons/r4.mjs [--live]  (repo root)
// GEM / GEMS: drawn here facet by facet (one polygon per facet, 5-step cool ramp, white glints), 2 px #181425 outline
// (ring 1 eight-connected, ring 2 four-connected), centred by the visible box.
// COIN / COINS / GOLD / PURSE / PURSEBIG: PixelLab sources (art-src/pixellab/icons-r4/coins1, sheet s_coins1.png, Endesga-snapped by
// tools/pixellab-icon-slice.mjs) LIFTED to the family: their 1 px outline becomes ink and a second 4-connected ink ring is added.
// Output: art-src/ui-icons/r4/<name>.png; --live also copies them to client/src/assets/ui/icons (old live PNGs first to art-src/ui-icons/old/r4/)
// and gem/gold item icons to client/src/assets/sprites/icons (gems.png, gold.png; olds in old/r4/items/).
import fs from 'fs';
import { PNG } from 'pngjs';

const S = 32;
const HEX = { ink: '181425', night: '262b44', dusk: '3a4466', navy: '124e89', sky: '0099db', cyan: '2ce8f5', white: 'ffffff', silver: 'c0cbdc',
  plum: '68386c', orchid: 'b55088', rose: 'f6757a', walnut: '733e39', gold: 'feae34', butter: 'fee761', orange: 'f77622' };
const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
const blank = () => new Array(S * S).fill(null);

const inPoly = (pts) => (x, y) => {
  const px = x + 0.5, py = y + 0.5; let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

// ---- 2 px ink outline around whatever is opaque in px (array of hex|null) ----
function outline(px, rings = 2) {
  let cur = px.slice();
  for (let r = 0; r < rings; r++) {
    const nb = r === 0 ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const next = cur.slice();
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (cur[y * S + x]) continue;
      if (nb.some(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < S && ny < S && cur[ny * S + nx]; })) next[y * S + x] = HEX.ink;
    }
    cur = next;
  }
  return cur;
}
// paint a layer (already outlined) over a base
const over = (base, top) => base.map((c, i) => top[i] ?? c);

// ---- the GEM: facets of a brilliant cut seen from the front, scaled + moved ----
// geometry in a 26 x 24 design box (0..26, 0..24); s = scale, (ox, oy) = where the box's top-left lands.
function gemLayer(s, ox, oy, glints = true) {
  const P = (x, y) => [ox + x * s, oy + y * s];
  const T1 = P(6, 0), a = P(10, 0), b = P(16, 0), T2 = P(20, 0);
  const G1 = P(0, 8), c = P(6.5, 8), e = P(13, 8), d = P(19.5, 8), G2 = P(26, 8), tip = P(13, 24);
  const facets = [
    [[T1, a, c, G1], HEX.cyan], // crown left, lit
    [[a, c, e], HEX.sky],
    [[a, b, e], HEX.cyan], // table
    [[b, e, d], HEX.sky],
    [[b, T2, G2, d], HEX.navy], // crown right, shade
    [[G1, c, tip], HEX.sky], // pavilion
    [[c, e, tip], HEX.cyan],
    [[e, d, tip], HEX.sky],
    [[d, G2, tip], HEX.navy],
  ];
  const px = blank();
  for (const [pts, col] of facets) { const m = inPoly(pts); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (m(x, y)) px[y * S + x] = col; }
  const set = (x, y, col) => { x = Math.round(x); y = Math.round(y); if (px[y * S + x]) px[y * S + x] = col; };
  // girdle line: a light rim along the widest row (left half white-ish, right half sky)
  const gy = Math.round(oy + 8 * s) - 1;
  for (let x = 0; x < S; x++) if (px[gy * S + x]) px[gy * S + x] = x < ox + 13 * s ? HEX.sky : HEX.navy;
  // core shadow (critic r4): a night band along the bottom-right pavilion edge (G2 -> tip)
  const [gx2, gy2] = G2, [tx, ty0] = tip, L = Math.hypot(tx - gx2, ty0 - gy2);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (px[y * S + x] !== HEX.navy || y + 0.5 < gy2) continue;
    const dist = Math.abs((ty0 - gy2) * (x + 0.5 - gx2) - (tx - gx2) * (y + 0.5 - gy2)) / L;
    if (dist <= 2.2 * s) px[y * S + x] = HEX.night;
  }
  if (glints) {
    // short top rim highlight on the lit crown (3 px), and ONE sparkle star (critic: fewer whites)
    const ty = Math.round(oy);
    for (let x = Math.round(ox + 6 * s) + 1; x < ox + 6 * s + 4; x++) set(x, ty, HEX.white);
    const sx = ox + 12 * s, sy = oy + 3.6 * s, R = s > 0.7 ? 2 : 1;
    for (let k = -R; k <= R; k++) { set(sx + k, sy, HEX.white); set(sx, sy + k, HEX.white); }
  }
  return px;
}

function recentre(px) {
  let x0 = S, y0 = S, x1 = -1, y1 = -1;
  px.forEach((c, i) => { if (!c) return; const x = i % S, y = Math.floor(i / S); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
  const dx = Math.round(S / 2 - (x0 + x1 + 1) / 2), dy = Math.round(S / 2 - (y0 + y1 + 1) / 2);
  const out = blank();
  px.forEach((c, i) => { if (c) { const nx = (i % S) + dx, ny = Math.floor(i / S) + dy; if (nx >= 0 && ny >= 0 && nx < S && ny < S) out[ny * S + nx] = c; } });
  return out;
}

// ---- lift a PixelLab 32x32 PNG: ring 1 (opaque edge) -> ink, plus a 4-connected ink ring outside ----
function lift(file) {
  const p = PNG.sync.read(fs.readFileSync(file));
  const px = blank();
  for (let i = 0; i < S * S; i++) if (p.data[i * 4 + 3] > 127) px[i] = [0, 1, 2].map((k) => p.data[i * 4 + k].toString(16).padStart(2, '0')).join('');
  const A = (x, y) => x >= 0 && y >= 0 && x < S && y < S && px[y * S + x];
  const out = px.slice();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (A(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !A(x + dx, y + dy))) out[y * S + x] = HEX.ink;
  }
  // outer ring: 4-connected (ring 2 of the family rule)
  const ring = out.slice();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (out[y * S + x]) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => A(x + dx, y + dy))) ring[y * S + x] = HEX.ink;
  }
  return recentre(ring);
}

function toPng(px) {
  const png = new PNG({ width: S, height: S });
  px.forEach((c, i) => { if (!c) return; const [r, g, b] = rgb(c); png.data.set([r, g, b, 255], i * 4); });
  return PNG.sync.write(png);
}

// ---- the SETTINGS cog: iron wheel with 6 teeth + a sunken steel hub, lit top-left ----
function cog() {
  const C = 15.5, px = blank();
  const inCog = (x, y) => {
    const dx = x + 0.5 - C - 0.5, dy = y + 0.5 - C - 0.5, r = Math.hypot(dx, dy);
    if (r <= 10.4) return true;
    if (r > 13.9) return false;
    const a = Math.atan2(dy, dx) + Math.PI / 6; // 6 teeth, one straight up
    const k = Math.round(a / (Math.PI / 3)) * (Math.PI / 3);
    const t = Math.abs(Math.sin(a - k)) * r; // distance from the tooth's centre line
    return t <= 3.4;
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (!inCog(x, y)) continue;
    const dx = x - C, dy = y - C, r = Math.hypot(dx, dy), lit = dx + dy; // < 0 = toward the top-left
    let col = lit < -5 ? HEX.silver : lit > 5 ? '5a6988' : '8b9bb4';
    if (r <= 6.9) col = r > 5.9 ? '5a6988' : null; // groove between wheel and hub
    if (r <= 5.9) col = lit < -3 ? '5a6988' : lit > 3 ? HEX.silver : '8b9bb4'; // sunken steel hub, lit from the inside edge (critic r4: a brass hub read as an eye)
    if (r <= 3.2) col = HEX.ink; // axle hole
    px[y * S + x] = col ?? '5a6988';
  }
  const set = (x, y, c) => { if (px[y * S + x]) px[y * S + x] = c; };
  // glints: one on the top-left teeth rim, one on the hub
  set(9, 6, HEX.white); set(10, 6, HEX.white); set(6, 10, HEX.white); set(6, 9, HEX.white); 
  return recentre(outline(px));
}

const SRC = 'art-src/pixellab/icons-r4/coins1';
const EMO = 'art-src/pixellab/icons-r4/emotes1';
export const ICONS = {
  gem: () => recentre(outline(gemLayer(1, 3, 4))),
  gems: () => {
    const back = outline(gemLayer(0.6, 14.5, 3)); // small gem behind, right
    const front = outline(gemLayer(0.8, 3, 9)); // main gem in front, left
    return recentre(over(back, front));
  },
  coin: () => lift(`${SRC}/c1.png`),
  coins: () => lift(`${SRC}/st4.png`),
  gold: () => lift(`${SRC}/st1.png`),
  purse: () => lift(`${SRC}/p1.png`),
  purseBig: () => lift(`${SRC}/s3.png`),
  // emotes (PixelLab sheet s_emotes1.png, sliced to art-src/pixellab/icons-r4/emotes1)
  settings: cog,
  gear: cog,
  smile: () => lift(`${EMO}/sm2.png`),
  big_smile: () => lift(`${EMO}/bg2.png`),
  frown: () => lift(`${EMO}/fr1.png`),
  shrug: () => lift(`${EMO}/sh2.png`),
};

const OUTDIR = 'art-src/ui-icons/r4';
fs.mkdirSync(OUTDIR, { recursive: true });
const live = process.argv.includes('--live');
for (const [name, fn] of Object.entries(ICONS)) {
  const buf = toPng(fn());
  fs.writeFileSync(`${OUTDIR}/${name}.png`, buf);
  if (live) {
    const dst = `client/src/assets/ui/icons/${name}.png`, old = `art-src/ui-icons/old/r4/${name}.png`;
    fs.mkdirSync('art-src/ui-icons/old/r4', { recursive: true });
    if (fs.existsSync(dst) && !fs.existsSync(old)) fs.copyFileSync(dst, old);
    fs.writeFileSync(dst, buf);
    const item = { gem: 'gems', gold: 'gold' }[name];
    if (item) {
      const idst = `client/src/assets/sprites/icons/${item}.png`, iold = `art-src/ui-icons/old/r4/items/${item}.png`;
      fs.mkdirSync('art-src/ui-icons/old/r4/items', { recursive: true });
      if (fs.existsSync(idst) && !fs.existsSync(iold)) fs.copyFileSync(idst, iold);
      fs.writeFileSync(idst, buf);
    }
  }
  console.log(name, live ? 'live' : 'draft');
}
