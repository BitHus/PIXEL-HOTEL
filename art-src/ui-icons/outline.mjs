// R8 OUTLINE PASS (owner 2 Dec: "big BLACK outlines do not fit the soft 3D look"). docs/RESEARCH-ICON-STYLE.md.
// Turns the family's 2 px #181425 ink outline into a softer outline, on any 32x32 PNG, without redrawing the art:
//   ink2  = today (unchanged, for the sheet)
//   ink1  = the outer ink ring removed: a 1 px #181425 line
//   tone  = 1 px, every outline pixel = a DARKER Endesga step of the colour it borders (selective outline, "sel-out")
//   lit   = tone + light from the top-left: outline pixels facing up/left one step darker, facing down/right two steps (the WINNER, R8)
// Ink pixels NOT connected to the outline (eyes, pupils, small marks) stay ink. Steam/sparkle pixels (no ink) stay.
// Usage: node art-src/ui-icons/outline.mjs <variant> <in.png> <out.png>   or import { soften }.
import fs from 'fs';
import { PNG } from 'pngjs';
// the palette is read here (not imported from family.mjs, which imports this file)
const PAL = [...fs.readFileSync('shared/src/palette.ts', 'utf8').matchAll(/'#([0-9a-fA-F]{6})'/g)].map((m) => m[1].toLowerCase());

const INK = 25;
// one step darker in the same hue family (hand-picked from the Endesga ramps; ink stays ink)
export const DARKER = [5, 0, 4, 5, 5, 6, 25, 6, 7, 0, 0, 1, 13, 14, 15, 25, 23, 16, 17, 21, 22, 23, 24, 24, 25, 25, 7, 6, 27, 7, 4, 5];
const DARK_FILL = new Set([5, 6, 14, 15, 16, 22, 23, 24, 27]);
const GREEN_FILL = new Set([12, 13]);
const RGB = PAL.map((h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]);
const idxOf = (r, g, b) => {
  let best = 0, bd = Infinity;
  RGB.forEach(([R, G, B], i) => { const d = (R - r) ** 2 + (G - g) ** 2 + (B - b) ** 2; if (d < bd) { bd = d; best = i; } });
  return best;
};

/** px: Int array of palette indices (-1 = transparent), w x h. Returns a new array. */
export function softenPx(px, w, h, variant) {
  if (variant === 'ink2') return px.slice();
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : px[y * w + x]);
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const N8 = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const isFill = (x, y) => { const c = at(x, y); return c >= 0 && c !== INK; };
  // 1) the outline ink = ink connected (8-n, through ink) to a pixel that touches transparency or the canvas edge; other ink = details, kept
  const conn = new Set(), stack = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) === INK && N8.some(([dx, dy]) => at(x + dx, y + dy) === -1)) { conn.add(y * w + x); stack.push(y * w + x); }
  while (stack.length) {
    const i = stack.pop(), x = i % w, y = (i / w) | 0;
    for (const [dx, dy] of N8) { const X = x + dx, Y = y + dy; if (at(X, Y) === INK && !conn.has(Y * w + X)) { conn.add(Y * w + X); stack.push(Y * w + X); } }
  }
  // 2) keep only the clean 1 px ring: outline ink 4-adjacent to a fill pixel; the rest (outer ring, diagonal corners) goes
  const out = px.slice(), line = new Set();
  for (const i of conn) {
    const x = i % w, y = (i / w) | 0;
    if (N4.some(([dx, dy]) => isFill(x + dx, y + dy))) line.add(i); else out[i] = -1;
  }
  if (variant === 'ink1') return out;
  const o = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : out[y * w + x]);
  // 3) recolour: the most common fill colour within 2 px, one (or two, on the shadow side) DARKER steps
  const res = out.slice();
  for (const i of line) {
    const x = i % w, y = (i / w) | 0;
    const count = new Map();
    for (const [dx, dy] of N8) {
      const c = o(x + dx, y + dy);
      if (c >= 0 && c !== INK) count.set(c, (count.get(c) ?? 0) + (dx === 0 || dy === 0 ? 3 : 1));
    }
    if (!count.size) continue; // a pure ink run (rare): keep it
    const base = [...count.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
    let c = DARKER[base];
    if (variant === 'lit') {
      const shadowSide = o(x + 1, y) === -1 || o(x, y + 1) === -1 || o(x + 1, y + 1) === -1;
      const litSide = o(x - 1, y) === -1 || o(x, y - 1) === -1;
      if (shadowSide && !litSide) c = DARKER[c];
    }
    // never let an outline vanish into its neighbour: when the darker step equals the fill, go one more
    if (c === base) c = DARKER[c];
    // VALUE FLOOR (critic R8): dark fills (slate, navy, plum, deep brown, dark green) keep an ink line all round, or they sink into the navy
    // slot; mid greens get ink on the shadow side so they do not sink into grass
    if (variant === 'lit' && DARK_FILL.has(base)) c = INK;
    else if (variant === 'lit' && GREEN_FILL.has(base) && c === DARKER[DARKER[base]]) c = INK;
    res[i] = c;
  }
  return res;
}

export function readPx(file) {
  const png = PNG.sync.read(fs.readFileSync(file));
  const px = new Array(png.width * png.height).fill(-1);
  for (let i = 0; i < px.length; i++) if (png.data[i * 4 + 3] > 0) px[i] = idxOf(png.data[i * 4], png.data[i * 4 + 1], png.data[i * 4 + 2]);
  return { px, w: png.width, h: png.height };
}
export function writePx(file, { px, w, h }) {
  const png = new PNG({ width: w, height: h });
  px.forEach((c, i) => { if (c < 0) return; const [r, g, b] = RGB[c]; png.data.set([r, g, b, 255], i * 4); });
  fs.writeFileSync(file, PNG.sync.write(png));
}
export function soften(inFile, outFile, variant) {
  const im = readPx(inFile);
  writePx(outFile, { ...im, px: softenPx(im.px, im.w, im.h, variant) });
}

if (process.argv[1] && process.argv[1].endsWith('outline.mjs') && process.argv.length >= 5) soften(process.argv[3], process.argv[4], process.argv[2]);
