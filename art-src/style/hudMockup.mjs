// HUD LAYOUT MOCKUP (docs/RESEARCH-CHAT-UI.md TOP BAR REDESIGN): code-drawn boxes at 1:1 CSS px, Endesga 32 only, no text (numbers = legend in the doc).
// Frames: 360x640 collapsed, 360x640 chat open, 412x780 collapsed, 780x412 collapsed. Run from the repo root:
//   node art-src/style/hudMockup.mjs   ->  docs/art-sheets/hud-layout-mockup.png
import fs from 'fs';
import { PNG } from 'pngjs';
import { PAL, inRound } from '../ui-icons/family.mjs';

const N = Object.fromEntries('rust clay cream sand oak walnut outline crimson red orange gold butter lime green forest pine navy sky cyan white silver steel slate dusk night ink magenta plum orchid rose skin tan'.split(' ').map((n, i) => [n, i]));
const rgb = (i) => [0, 2, 4].map((k) => parseInt(PAL[i].slice(k, k + 2), 16));
const FR = [{ w: 360, h: 640, open: false }, { w: 360, h: 640, open: true }, { w: 412, h: 780, open: false }, { w: 780, h: 412, open: false }];
const GAP = 24, W = FR.reduce((s, f) => s + f.w + GAP, GAP), H = 780 + 2 * GAP;
const png = new PNG({ width: W, height: H });
const put = (x, y, c, a = 1) => {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4, col = rgb(c);
  for (let k = 0; k < 3; k++) png.data[i + k] = png.data[i + k] * (1 - a) + col[k] * a;
  png.data[i + 3] = 255;
};
let ox = 0, oy = 0;
const P = (x, y, c, a) => put(ox + x, oy + y, c, a);
const rect = (x, y, w, h, c, a = 1) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(x + i, y + j, c, a); };
function rr(x, y, w, h, r, fill, a = 1, line = null) {
  const m = inRound(0, 0, w - 1, h - 1, r);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!m(i, j)) continue;
    const e = !m(i - 1, j) || !m(i + 1, j) || !m(i, j - 1) || !m(i, j + 1);
    P(x + i, y + j, e && line !== null ? line : fill, e && line !== null ? 1 : a);
  }
}
const disc = (cx, cy, r, fill, a = 1, ring = null) => rr(cx - r, cy - r, 2 * r, 2 * r, r, fill, a, ring);
// 3x5 digits, scaled 2
const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
function num(n, x, y) {
  [...String(n)].forEach((ch, k) => {
    for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (DIG[+ch][j * 3 + i] === '1') rect(x + k * 8 + i * 2, y + j * 2, 2, 2, N.ink);
  });
}
const tag = (n, x, y) => { const w = String(n).length * 8 + 4; rr(Math.round(x), Math.round(y), w, 16, 4, N.butter, 1, N.ink); num(n, Math.round(x) + 3, Math.round(y) + 3); };

function frame(f) {
  const { w, h } = f;
  rect(0, 0, w, h, N.night);
  rect(0, 0, w, h, N.navy, 0.35);
  rect(0, Math.round(h * 0.5), w, Math.round(h * 0.35), N.walnut, 0.55); // a tavern floor hint
  rect(0, 0, w, 3, N.ink); rect(0, h - 3, w, 3, N.ink); rect(0, 0, 3, h, N.ink); rect(w - 3, 0, 3, h, N.ink);
  const top = 4; // safe-area insets are added in CSS; the mockup shows 0
  const gemW = w >= 780 ? 80 : 72, menuX = w - 8 - 48, gemX = menuX - 6 - gemW;
  // 1 player chip (xp ring) + 2 level badge
  disc(32, top + 24, 24, N.green); disc(32, top + 24, 20, N.dusk, 1, N.ink); disc(32, top + 24, 12, N.skin);
  rr(38, top + 32, 20, 16, 8, N.ink, 1, N.silver); rect(44, top + 38, 8, 4, N.cream);
  // 3 guide chip under the player chip
  rr(8, top + 54, 48, 48, 8, N.dusk, 1, N.ink); disc(32, top + 78, 12, N.gold, 0.8); disc(48, top + 62, 5, N.red);
  // 5 gems pill, 6 menu
  rr(gemX, top, gemW, 44, 22, N.ink, 0.8, N.slate); rr(gemX + 8, top + 10, 24, 24, 6, N.cyan); rect(gemX + 38, top + 17, gemW - 50, 10, N.cyan, 0.9);
  disc(menuX + 24, top + 24, 24, N.ink, 0.8, N.slate);
  for (let k = 0; k < 3; k++) rr(menuX + 12, top + 15 + k * 9, 24, 5, 2, N.cream);
  disc(menuX + 44, top + 4, 5, N.red);
  // 7 the sign hanging from the right edge (flush, rounded on the left), the night clock under it
  const sx = w - 44, sy = top + 56;
  rr(sx, sy, 60, 80, 10, N.oak, 1, N.ink); rect(sx + 3, sy + 2, 1, 70, N.sand, 0.6);
  rr(sx + 6, sy + 8, 32, 22, 3, N.ink, 1, N.walnut); rect(sx + 10, sy + 16, 24, 6, N.lime);
  rect(sx + 10, sy + 31, 2, 8, N.silver); rect(sx + 32, sy + 31, 2, 8, N.silver);
  rr(sx + 5, sy + 52, 34, 20, 6, N.ink, 0.85); rect(sx + 9, sy + 58, 26, 8, N.gold);
  // 8 the corner column (Worlds, Catalog, Build)
  const colTop = h > w ? Math.round(h * 0.58) : Math.round(h * 0.38);
  for (let k = 0; k < 3; k++) disc(w - 32, colTop + 24 + k * 56, 24, N.ink, 0.8, N.slate);
  // 9 hotbar
  const hx = Math.round((w - 6 * 54) / 2) - 24;
  for (let k = 0; k < 6; k++) rr(hx + k * 54, h - 76, 48, 48, 6, N.dusk, 1, k === 4 ? N.gold : N.walnut);
  // 4 the chat bar: in the gap between the two clusters, 36 px tall
  const gapL = 62, gapR = gemX - 6;
  const bw = w >= 780 ? 300 : gapR - gapL, bx = w >= 780 ? Math.round((w - bw) / 2) : gapL;
  rr(bx, top + 4, bw, 36, 18, N.ink, 0.85, f.open ? N.gold : N.slate);
  rr(bx + 6, top + 11, 22, 22, 6, N.cream); disc(bx + 17, top + 22, 3, N.slate);
  rect(bx + 34, top + 18, Math.max(24, bw - 64), 5, N.cream, 0.9); rect(bx + 34, top + 26, Math.max(16, (bw - 64) / 2), 4, N.silver, 0.7);
  disc(bx + bw - 14, top + 22, 5, f.open ? N.slate : N.red);
  tag(4, bx + bw / 2 - 6, top + 44);
  // 10 the open sheet drops under the bar and leaves the right edge strip free
  if (f.open) {
    const shx = 8, shy = 58, shw = w - 8 - 60, shh = Math.round(h * 0.4);
    rr(shx, shy, shw, shh, 8, N.dusk, 0.96, N.slate);
    for (let k = 0; k < 7; k++) {
      const c = [N.cream, N.slate, N.rose, N.gold, N.cream, N.silver, N.cream][k], a = (k * 37) % 90;
      rect(shx + 10, shy + 12 + k * 17, 40 + a, 6, c); rect(shx + 56 + a, shy + 12 + k * 17, 60 + ((k * 23) % 60), 6, c, 0.7);
    }
    rr(shx + 8, shy + shh - 52, shw - 74, 44, 4, N.ink, 1, N.slate); rr(shx + shw - 62, shy + shh - 52, 54, 44, 4, N.orange, 1, N.ink);
    rect(shx + shw / 2 - 18, shy + 2, 36, 3, N.slate); // drag handle
    tag(10, shx + 4, shy + shh + 4);
  }
  const tags = [[1, 48, top - 2], [5, gemX + gemW / 2 - 4, top + 48], [6, menuX + 18, top + 48], [7, sx - 22, sy + 30], [8, w - 48, colTop - 20], [9, hx + 120, h - 94]];
  if (!f.open) tags.push([3, 60, top + 90]);
  for (const t of tags) tag(...t);
}
for (let i = 0; i < png.data.length; i += 4) { const c = rgb(N.outline); png.data[i] = c[0]; png.data[i + 1] = c[1]; png.data[i + 2] = c[2]; png.data[i + 3] = 255; }
let x = GAP;
for (const f of FR) { ox = x; oy = GAP; frame(f); x += f.w + GAP; }
fs.mkdirSync('docs/art-sheets', { recursive: true });
fs.writeFileSync('docs/art-sheets/hud-layout-mockup.png', PNG.sync.write(png));
console.log('wrote docs/art-sheets/hud-layout-mockup.png', W, 'x', H);
