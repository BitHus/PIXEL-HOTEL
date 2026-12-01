// STYLE FIVE mood sheet (docs/STYLE-GUIDE-FIVE.md): ONE code-drawn page with the rulebook's samples:
// the ramps (Endesga 32 only), the block bevel (light top-left, dark bottom-right, 1 px each), the outline rule
// (icons 2 px ink; world no outline, a warm rim on actors), the UI shapes (disc, selected disc, pill, panel, slots;
// three radii only: 4, 8, full), the mood tiles and the owner's staircase piece drawn in the game style.
// Original art only; nothing traced from any game or photo.
// Run from the repo root:  node art-src/style/sheet.mjs   ->  docs/art-sheets/style-five.png
import fs from 'fs';
import { PNG } from 'pngjs';
import { PAL, render, inRound, inEllipse, or, and, not, inRect } from '../ui-icons/family.mjs';

const W = 1200, H = 940;
const png = new PNG({ width: W, height: H });
const rgb = (i) => [0, 2, 4].map((k) => parseInt(PAL[i].slice(k, k + 2), 16));
// palette indices by our names (shared/src/palette.ts PALETTE_NAMES)
const N = Object.fromEntries('rust clay cream sand oak walnut outline crimson red orange gold butter lime green forest pine navy sky cyan white silver steel slate dusk night ink magenta plum orchid rose skin tan'.split(' ').map((n, i) => [n, i]));

function put(x, y, c, a = 1) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4, [r, g, b] = rgb(c);
  png.data[i] = png.data[i] * (1 - a) + r * a;
  png.data[i + 1] = png.data[i + 1] * (1 - a) + g * a;
  png.data[i + 2] = png.data[i + 2] * (1 - a) + b * a;
  png.data[i + 3] = 255;
}
const rect = (x, y, w, h, c, a = 1) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, c, a); };
// rounded rect by pixel centre test (radius r); optional 1 px line and lit top edge
function rrect(x, y, w, h, r, fill, a = 1, line = null, lit = null) {
  const m = inRound(0, 0, w - 1, h - 1, r);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!m(i, j)) continue;
    const edge = !m(i - 1, j) || !m(i + 1, j) || !m(i, j - 1) || !m(i, j + 1);
    if (edge && line !== null) put(x + i, y + j, line);
    else if (lit !== null && !m(i, j - 2)) put(x + i, y + j, lit);
    else put(x + i, y + j, fill, a);
  }
}
function disc(cx, cy, r, fill, a, ring, ringW) {
  for (let y = -r - 2; y <= r + 2; y++) for (let x = -r - 2; x <= r + 2; x++) {
    const d = Math.hypot(x + 0.5, y + 0.5);
    if (d <= r - ringW) put(cx + x, cy + y, fill, a);
    else if (d <= r) put(cx + x, cy + y, ring);
  }
}

// ---------- a tiny 3x5 pixel font (our own) ----------
const ROWS = {
  A: '.#. #.# ### #.# #.#', B: '##. #.# ##. #.# ##.', C: '.## #.. #.. #.. .##', D: '##. #.# #.# #.# ##.', E: '### #.. ##. #.. ###', F: '### #.. ##. #.. #..',
  G: '.## #.. #.# #.# .##', H: '#.# #.# ### #.# #.#', I: '### .#. .#. .#. ###', J: '..# ..# ..# #.# .#.', K: '#.# #.# ##. #.# #.#', L: '#.. #.. #.. #.. ###',
  M: '#.# ### ### #.# #.#', N: '##. #.# #.# #.# #.#', O: '.#. #.# #.# #.# .#.', P: '##. #.# ##. #.. #..', Q: '.#. #.# #.# ##. .##', R: '##. #.# ##. #.# #.#',
  S: '.## #.. .#. ..# ##.', T: '### .#. .#. .#. .#.', U: '#.# #.# #.# #.# ###', V: '#.# #.# #.# #.# .#.', W: '#.# #.# ### ### #.#', X: '#.# #.# .#. #.# #.#',
  Y: '#.# #.# .#. .#. .#.', Z: '### ..# .#. #.. ###', 0: '### #.# #.# #.# ###', 1: '.#. ##. .#. .#. ###', 2: '##. ..# .#. #.. ###', 3: '##. ..# .#. ..# ##.',
  4: '#.# #.# ### ..# ..#', 5: '### #.. ##. ..# ##.', 6: '.## #.. ### #.# ###', 7: '### ..# .#. .#. .#.', 8: '### #.# ### #.# ###', 9: '### #.# ### ..# ##.',
  ' ': '... ... ... ... ...', '.': '... ... ... ... .#.', ',': '... ... ... .#. #..', ':': '... .#. ... .#. ...', '-': '... ... ### ... ...', '+': '... .#. ### .#. ...',
  '/': '..# ..# .#. #.. #..', '%': '#.# ..# .#. #.. #.#', '(': '.#. #.. #.. #.. .#.', ')': '.#. ..# ..# ..# .#.', '=': '... ### ... ### ...', '>': '#.. .#. ..# .#. #..',
  "'": '.#. .#. ... ... ...', '#': '#.# ### #.# ### #.#',
};
const glyph = (ch) => (ROWS[ch] ?? ROWS[' ']).replace(/ /g, '');
function text(s, x, y, sc, c, shadow = N.ink) {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = glyph(ch);
    for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j * 3 + i] === '#') {
      if (shadow !== null) rect(cx + i * sc + Math.max(1, sc / 2), y + j * sc + Math.max(1, sc / 2), sc, sc, shadow);
    }
    for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j * 3 + i] === '#') rect(cx + i * sc, y + j * sc, sc, sc, c);
    cx += 4 * sc;
  }
  return cx;
}

// ---------- background: night page with a faint 8 px grid of the spacing rule ----------
rect(0, 0, W, H, N.night);
for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 8) put(x, y, N.dusk, 0.35);

text('POCKETBARREL  STYLE FIVE', 24, 20, 5, N.cream);
text('ONE LOOK: COSY TAVERN LIGHT + TOY BLOCKS + TIDY HUD. PATTERNS ONLY, ORIGINAL ART, ENDESGA 32.', 24, 56, 2, N.steel, null);

// ---------- 1 RAMPS ----------
const RAMPS = [
  ['WOOD', ['outline', 'walnut', 'oak', 'sand', 'cream']],
  ['STONE', ['night', 'dusk', 'slate', 'steel', 'silver']],
  ['TOY GRASS', ['pine', 'forest', 'green', 'lime', 'butter']],
  ['EMBER', ['crimson', 'rust', 'orange', 'gold', 'butter']],
  ['RED CLOTH', ['plum', 'crimson', 'red', 'rose', 'skin']],
  ['WATER GEM', ['night', 'navy', 'sky', 'cyan', 'white']],
  ['CANDY', ['plum', 'orchid', 'rose', 'skin', 'white']],
  ['BRICK CLAY', ['walnut', 'rust', 'clay', 'sand', 'cream']],
  ['SKIN', ['walnut', 'tan', 'skin', 'cream']],
  ['UI DARK', ['ink', 'night', 'dusk', 'slate', 'cream']],
  ['STAIR ACCENT', ['ink', 'navy', 'sky', 'gold', 'butter']],
];
let y0 = 88;
text('1 RAMPS  DARK > LIGHT, HUE SHIFT', 24, y0, 2, N.gold);
RAMPS.forEach(([name, ramp], k) => {
  const y = y0 + 22 + k * 30;
  text(name, 24, y + 8, 2, N.cream, null);
  ramp.forEach((c, i) => {
    rect(150 + i * 42, y, 38, 24, N.ink);
    rect(151 + i * 42, y + 1, 36, 22, N[c]);
  });
});
text('3 STEPS + OUTLINE PER MATERIAL IN ICONS; 4 IN TEXTURES', 24, y0 + 22 + RAMPS.length * 30 + 4, 1, N.steel, null);

// ---------- 2 BLOCK BEVEL ----------
// a 32x32 face as ramp offsets (0 = base); bevel: top row + left col = +1, bottom row + right col = -1
function face(pattern, seed) {
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const f = [];
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    let o = 0;
    if (pattern === 'planks' && y % 8 === 7) o = -1;
    if (pattern === 'planks' && y % 8 === 0) o = 1;
    if (pattern === 'stone' && (y % 11 === 10 || (x + (Math.floor(y / 11) % 2) * 8) % 16 === 15)) o = -1;
    if (pattern !== 'candy' && rnd() < 0.1) o += rnd() < 0.5 ? 1 : -1; // speckle noise, about 10 % of texels
    if (pattern === 'candy' && x + y < 12 && x + y > 7) o = 2; // one gloss stripe
    if (x === 0 || y === 0) o = 1;
    if (x === 31 || y === 31) o = -1;
    f.push(o);
  }
  return f;
}
function cube(cx, top, a, ramp, base, pat, topRamp = ramp, topBase = base) {
  const F = face(pat, 7), T = face(pat === 'planks' ? 'planks' : pat, 11);
  const pick = (r, b, f, u, v, shift) => {
    const t = f[Math.min(31, Math.floor(v * 32)) * 32 + Math.min(31, Math.floor(u * 32))];
    return N[r[Math.max(0, Math.min(r.length - 1, b + t + shift))]];
  };
  for (let y = top; y < top + 2 * a; y++) for (let x = cx - a; x < cx + a; x++) {
    const px = x + 0.5, py = y + 0.5;
    // top rhombus
    const p = (px - cx) / a, q = (2 * (py - top)) / a;
    let u = (q + p) / 2, v = (q - p) / 2;
    if (u >= 0 && v >= 0 && u < 1 && v < 1) { put(x, y, pick(topRamp, topBase, T, u, v, 0)); continue; }
    if (px < cx) { // left face (lit side, base)
      u = (px - (cx - a)) / a; v = (py - (top + a / 2 + (u * a) / 2)) / a;
      if (u >= 0 && u < 1 && v >= 0 && v < 1) { put(x, y, pick(ramp, base, F, u, v, 0)); continue; }
    } else { // right face (shade side, one step down)
      u = (px - cx) / a; v = (py - (top + a - (u * a) / 2)) / a;
      if (u >= 0 && u < 1 && v >= 0 && v < 1) { put(x, y, pick(ramp, base, F, u, v, -1)); continue; }
    }
  }
}
text('2 BLOCKS  32 TEXELS, BEVEL 1 PX: LIT TOP-LEFT, DARK BOTTOM-RIGHT', 440, y0, 2, N.gold);
const toy = ['pine', 'forest', 'green', 'lime', 'butter'];
const soil = ['outline', 'walnut', 'oak', 'sand', 'cream'];
const blocks = [
  ['GRASS', soil, 2, 'grass', toy, 3],
  ['STONE', ['night', 'dusk', 'slate', 'steel', 'silver'], 2, 'stone'],
  ['PLANKS', soil, 2, 'planks'],
  ['CANDY', ['plum', 'orchid', 'rose', 'skin', 'white'], 2, 'candy'],
];
blocks.forEach(([name, r, b, pat, tr, tb], k) => {
  const cx = 500 + k * 130;
  cube(cx, y0 + 30, 52, r, b, pat, tr ?? r, tb ?? b);
  text(name, cx - 22, y0 + 142, 2, N.cream, null);
});
// zoomed face with the bevel callouts
{
  const f = face('stone', 3), zx = 1030, zy = y0 + 30, z = 4, r = ['night', 'dusk', 'slate', 'steel', 'silver'];
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) rect(zx + x * z, zy + y * z, z, z, N[r[Math.max(0, Math.min(4, 2 + f[y * 32 + x]))]]);
  text('FACE X4', zx + 30, zy + 134, 2, N.cream, null);
}
text('TOP = LIGHT STEP, LEFT = BASE, RIGHT = ONE STEP DOWN. NOISE ABOUT 10% OF TEXELS, ONE STEP. TONE +2.5% PER LEVEL.', 440, y0 + 168, 1, N.steel, null);

// ---------- 3 OUTLINE ----------
const y3 = 300;
text('3 OUTLINE  ICONS 2 PX INK; WORLD NONE, WARM RIM ON ACTORS', 440, y3, 2, N.gold);
const mug = render([
  { m: inRound(18, 10, 25, 22, 3), ramp: [3, 4, 5] },
  { m: and(inRound(20, 12, 23, 20, 1), not(inRect(0, 0, 0, 0))), ramp: [24, 24, 24], shade: 'flat', edge: null },
  { m: inRound(6, 8, 20, 27, 2), ramp: [3, 4, 5] },
  { m: inRound(6, 12, 20, 14, 1), ramp: [21, 20, 22], loW: 1 },
  { m: inRound(6, 21, 20, 23, 1), ramp: [21, 20, 22], loW: 1 },
  { m: or(inEllipse(13, 7, 8.5, 3.5), inEllipse(9, 6, 3, 3), inEllipse(16, 5.5, 3.5, 3)), ramp: [19, 2, 3], shade: 'sphere', c: [13, 6, 8, 4] },
]);
const drawIcon = (px, x, y, z) => px.forEach((c, i) => { if (c >= 0) rect(x + (i % 32) * z, y + Math.floor(i / 32) * z, z, z, c); });
drawIcon(mug, 440, y3 + 26, 4);
text('ICON 32 X4', 450, y3 + 160, 2, N.cream, null);
disc(640, y3 + 90, 26, N.ink, 0.62, N.slate, 1.5);
drawIcon(mug, 624, y3 + 74, 1);
text('1X ON DISC', 606, y3 + 160, 2, N.cream, null);
// blocky figure: cosy three-head (variant B numbers), flat colours, top-left light step, rim on the shade side
{
  const k = 120, fx = 820, base = y3 + 175; // 1 cell = 120 px
  const part = (w, h, yb, r, ramp, xoff = 0) => {
    const ww = Math.round(w * k), hh = Math.round(h * k), x = Math.round(fx + xoff * k - ww / 2), y = Math.round(base - yb * k - hh);
    const m = inRound(0, 0, ww - 1, hh - 1, r * k);
    for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) {
      if (!m(i, j)) continue;
      let c = ramp[1];
      if (!m(i - 3, j) || !m(i, j - 3)) c = ramp[2];
      if (!m(i + 2, j)) c = N.butter; // warm rim on the far edge (world: fresnel rim, no ink line)
      put(x + i, y + j, c);
    }
  };
  part(0.165, 0.47, 0, 0.05, [N.outline, N.walnut, N.oak], -0.108);
  part(0.165, 0.47, 0, 0.05, [N.outline, N.walnut, N.oak], 0.108);
  part(0.44, 0.43, 0.44, 0.08, [N.plum, N.crimson, N.red]);
  part(0.58, 0.5, 0.86, 0.18, [N.tan, N.skin, N.cream]);
  rect(fx - 22, base - 0.86 * k - 30, 8, 12, N.ink); rect(fx + 14, base - 0.86 * k - 30, 8, 12, N.ink);
  // proportion marks
  for (const [h, lab] of [[1.36, 'HEAD 37%'], [0.86, 'BODY'], [0.44, 'LEGS']]) { rect(fx + 80, base - h * k, 40, 1, N.gold); text(lab, fx + 124, base - h * k - 4, 1, N.cream, null); }
  rect(fx + 80, base, 40, 1, N.gold);
  text('BLOCKY B, 1.36 CELLS', fx - 60, base + 8, 2, N.cream, null);
}
// light arrow
{
  text('LIGHT', 1080, y3 + 40, 2, N.butter, null);
  for (let i = 0; i < 50; i++) { rect(1084 + i, y3 + 62 + i, 3, 3, N.butter); }
  for (let i = 0; i < 12; i++) { rect(1134 - i, y3 + 112, 3, 3, N.butter); rect(1134, y3 + 112 - i, 3, 3, N.butter); }
  text('TOP-LEFT', 1080, y3 + 128, 2, N.butter, null);
}

// ---------- 4 UI ----------
const y4 = 520;
text('4 UI  RADII 4 / 8 / FULL, 8 PX GRID, TOUCH 44+', 24, y4, 2, N.gold);
// a fake world strip behind the HUD samples (tavern floor planks)
for (let y = y4 + 24; y < y4 + 200; y++) for (let x = 24; x < 760; x++) put(x, y, (y >> 3) % 2 ? N.walnut : N.outline, 1);
for (let y = y4 + 24; y < y4 + 200; y += 16) for (let x = 24; x < 760; x++) put(x, y, N.ink);
disc(80, y4 + 80, 26, N.ink, 0.62, N.slate, 1.5); drawIcon(mug, 64, y4 + 64, 1);
text('DISC 52', 52, y4 + 116, 2, N.cream);
disc(160, y4 + 80, 26, N.dusk, 0.85, N.gold, 2.5); drawIcon(mug, 144, y4 + 64, 1);
text('PICKED', 134, y4 + 116, 2, N.cream);
// pill
rrect(214, y4 + 58, 120, 44, 22, N.ink, 0.7, N.slate);
for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) if (Math.abs(i - 7.5) + Math.abs(j - 7.5) < 8) put(232 + i, y4 + 72 + j, j < 6 ? N.cyan : i < 8 ? N.sky : N.navy);
text('240', 262, y4 + 70, 4, N.cream);
text('PILL 44, FULL', 214, y4 + 116, 2, N.cream);
// hotbar slots, radius 4
for (let k = 0; k < 5; k++) {
  const sel = k === 1;
  rrect(360 + k * 60, y4 + 54, 52, 52, 4, sel ? N.dusk : N.ink, 0.8, sel ? N.gold : N.ink, sel ? N.gold : N.dusk);
  if (k < 3) drawIcon(mug, 370 + k * 60, y4 + 64, 1);
  if (k < 3) text(String(3 + k * 4), 398 + k * 60, y4 + 92, 2, N.cream);
}
text('SLOTS 52, R4, COUNT BOTTOM-RIGHT', 360, y4 + 116, 2, N.cream);
// panel
rrect(780, y4 + 24, 396, 176, 8, N.night, 0.94, N.ink, N.slate);
text('PANEL R8', 800, y4 + 40, 3, N.cream, N.ink);
rect(800, y4 + 64, 356, 1, N.slate);
for (let k = 0; k < 3; k++) {
  rrect(800 + k * 120, y4 + 76, 108, 96, 8, N.dusk, 1, N.ink, N.slate);
  drawIcon(mug, 838 + k * 120, y4 + 88, 1);
  text(['ALE', 'STEW', 'PIE'][k], 832 + k * 120, y4 + 132, 2, N.cream, null);
  text('TILE', 832 + k * 120, y4 + 150, 2, N.steel, null);
}
text('PIXEL FONT, 1 PX INK OUTLINE ON THE WORLD; SIZES 16 / 14 / 13 / 12, NUMBERS 20', 24, y4 + 140, 2, N.cream);
text('ONE ACCENT: CANDLE GOLD = PICKED / ACT HERE; GREEN = READY; RED = DANGER', 24, y4 + 164, 2, N.cream);

// ---------- 5 MOOD ----------
const y5 = 740;
text('5 MOOD  ONE WARM KEY, COOL OUTSIDE', 24, y5, 2, N.gold);
function mood(x, label, bg, ground, glow, glowC) {
  rect(x, y5 + 22, 220, 150, bg);
  rect(x, y5 + 122, 220, 50, ground);
  if (glow) for (let y = 0; y < 150; y++) for (let i = 0; i < 220; i++) {
    const d = Math.hypot(i - 110, (y - 100) * 1.4) / 90;
    if (d < 1) put(x + i, y5 + 22 + y, glowC, (1 - d) * glow);
  }
  text(label, x + 8, y5 + 30, 2, N.cream);
}
mood(24, 'TAVERN NIGHT (KEEP)', N.night, N.walnut, 0.55, N.orange);
mood(256, 'REALM DAY (TOY)', N.sky, N.green, 0.18, N.butter);
mood(488, 'CRYPT (COOL)', N.ink, N.dusk, 0.35, N.cyan);

// ---------- 6 OWNER STAIR (game style, original) ----------
text('6 STAIR PIECE  STEP BLOCKS, RUNNER, BRASS', 736, y5, 2, N.gold);
{
  const sx = 760, sy = y5 + 170, st = 22, rise = 18;
  rect(736, y5 + 22, 440, 150, N.night);
  for (let k = 0; k < 6; k++) {
    const x = sx + k * st * 2, y = sy - (k + 1) * rise;
    // step block: dark wood front + light trim line, blue runner on the tread
    rect(x, y, 300 - k * st * 2 + 100, rise, N.walnut);
    rect(x, y, 300 - k * st * 2 + 100, 2, N.sand);
    rect(x, y + rise - 2, 300 - k * st * 2 + 100, 2, N.outline);
    rect(x + 30, y + 2, 120, rise - 4, N.navy);
    rect(x + 30, y + 2, 120, 4, N.sky);
    rect(x + 36, y + 2, 3, rise - 4, N.ink); rect(x + 141, y + 2, 3, rise - 4, N.ink);
    // brass baluster with a glass ball on the first and last posts
    rect(x + 8, y - 34, 5, 34, N.gold); rect(x + 8, y - 34, 2, 34, N.butter); rect(x + 12, y - 34, 1, 34, N.orange);
  }
  for (let i = 0; i < 6 * st * 2; i++) rect(sx + 4 + i, sy - rise - 40 - (i * rise) / (st * 2), 4, 6, N.walnut);
  disc(sx + 10, sy - rise - 46, 9, N.navy, 1, N.ink, 1.5);
  put(sx + 7, sy - rise - 50, N.white); put(sx + 8, sy - rise - 50, N.white); put(sx + 7, sy - rise - 49, N.cyan);
  // wall lantern
  rrect(1140, y5 + 52, 18, 26, 4, N.gold, 1, N.outline);
  rect(1145, y5 + 58, 8, 14, N.butter);
}

fs.mkdirSync('docs/art-sheets', { recursive: true });
fs.writeFileSync('docs/art-sheets/style-five.png', PNG.sync.write(png));
console.log('wrote docs/art-sheets/style-five.png', W, 'x', H);
