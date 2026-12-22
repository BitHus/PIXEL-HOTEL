// GEM 22 DEC (owner: 'the gem next to the gem number is not great'): the gem icons, drawn as flat vector facets (no WebGL) in ONE style:
// a thick ink outline, three facet tones per value colour plus a lit facet, thin seams, ONE white glint and a small spark.
//   1   blue    chunky hex brilliant (the resting icon of every gem surface)      navy / sky / cyan
//   5   green   lying step-cut bar                                               forest / green / lime
//   10  violet  tall point (upright hex, short crown, long point down)           plum / orchid / rose
//   50  amber   double point (upright 8-sided bipyramid); gold only as the lit facet   walnut / rust / orange (+ gold)
//   100 crimson crown stone (wide 10-sided, five crown points, a white star)     plum / crimson / red
// The cuts and ramps follow fx/gemShapes.ts + fx/gemLook.ts (vault Art direction 'Gem-uiterlijk en vlucht'), with fewer, bigger facets.
// Usage: node e2e/tools/gem-chunky-bake.mjs [outDir]
// Writes client/src/assets/ui/icons/gem-crystal-<v>.png (64 x 64; ui/gemCrystal.ts) and client/src/assets/ui/gems/gem-spin-<v>.png
// (768 x 64, 12 frames over one period of the cut; ui/gemSpin.ts). With outDir: also gem-<v>-256.png (a big look for sheets).
// Colours are Endesga 32 (shared/src/palette.ts); edges are anti-aliased like the other baked charms (skin.css GEM R2).
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const INK = '#181425', WHITE = '#ffffff';
const TILT = 27, OUTLINE = 5.2, FRAMES = 12;
/** A facet takes the lit tone only when it faces this far left: a facet turning past the front never flashes white (spin). */
const LIT_CUT = -0.5;

const rad = (d) => (d * Math.PI) / 180;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** n points round Y; `off` in degrees (a ring whose flat side should face the viewer needs a vertex pair round 90 degrees). */
const ring = (n, r, y, off = 0, rz = r) => Array.from({ length: n }, (_, i) => { const a = rad(off) + (i / n) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * rz]; });
const band = (a, b) => a.map((_, i) => ({ pts: [a[i], b[i], b[(i + 1) % a.length], a[(i + 1) % a.length]] }));
const fan = (r, tip, table = false) => r.map((_, i) => ({ pts: [tip, r[i], r[(i + 1) % r.length]], table }));
const rect = (hx, hz, y) => [[hx, y, hz], [hx, y, -hz], [-hx, y, -hz], [-hx, y, hz]];

/** tones: lit (the one facet square to the light), light, mid, dark. period = degrees after which the cut looks the same. */
export const CUTS = {
  1: {
    tones: [WHITE, '#2ce8f5', '#0099db', '#124e89'], period: 60, yaw: 0,
    faces: () => { const t = ring(6, 0.6, 0.44), g = ring(6, 1, 0); return [{ pts: t, table: true }, ...band(t, g), ...fan(g, [0, -1.3, 0])]; },
    chip: [-0.25, 0.44, -0.02], spark: [0.36, 0.13, 0.8],
  },
  5: {
    tones: [WHITE, '#63c74d', '#3e8948', '#265c42'], period: 180, yaw: -24,
    faces: () => { const t = rect(1.0, 0.42, 0.62), g = rect(1.4, 0.8, 0.06), k = rect(1.0, 0.3, -0.62); return [{ pts: t, table: true }, ...band(t, g).map((f, i) => ({ ...f, noLit: i % 2 === 1 })), ...band(g, k), { pts: k }]; }, // the long sides never go white in the turn
    chip: [-0.45, 0.62, 0], spark: [0.75, 0.3, 0.5],
  },
  10: {
    tones: [WHITE, '#f6757a', '#b55088', '#68386c'], period: 60, yaw: 0,
    faces: () => { const t = ring(6, 0.36, 1.1), g = ring(6, 0.78, 0.5); return [{ pts: t, table: true }, ...band(t, g), ...fan(g, [0, -1.55, 0])]; },
    chip: null, spark: [0.2, 0.75, 0.6],
  },
  50: {
    // gold stays the small lit facet (it must not read as rank gold): orange is the body
    tones: ['#feae34', '#f77622', '#be4a2f', '#733e39'], period: 45, yaw: 0,
    faces: () => { const g = ring(8, 1, 0, 22.5); return [...fan(g, [0, 1.4, 0]), ...fan(g, [0, -1.4, 0])]; },
    chip: null, spark: [0.12, 0.55, 0.62], upperTones: [0, 1, 2], lowerTones: [1, 2, 3],
  },
  100: {
    tones: [WHITE, '#e43b44', '#a22633', '#68386c'], period: 72, yaw: 0,
    faces: () => {
      const t = ring(10, 0.7, 0.5).map((p, i) => (i % 2 === 0 ? [p[0] * 1.18, 0.98, p[2] * 1.18] : p)), g = ring(10, 1.3, 0.1);
      return [...fan(t, [0, 0.5, 0], true), ...band(t, g), ...fan(g, [0, -1.1, 0])];
    },
    chip: null, star: [0, 0.5, 0], spark: null,
  },
};

const star = (x, y, r, w) => `<path d="M${x} ${y - r}L${x + w} ${y - w}L${x + r} ${y}L${x + w} ${y + w}L${x} ${y + r}L${x - w} ${y + w}L${x - r} ${y}L${x - w} ${y - w}Z" fill="${WHITE}"/>`;

/** One frame as SVG text; `turn` in degrees on top of the cut's own yaw, `px` = the picture size. */
export function gemSvg(value, turn = 0, px = 64, glint = true) {
  const cut = CUTS[value], t = rad(TILT), a = rad(turn + cut.yaw), ca = Math.cos(a), sa = Math.sin(a);
  const spin = (p) => [p[0] * ca - p[2] * sa, p[1], p[0] * sa + p[2] * ca];
  const raw = cut.faces();
  const all = raw.flatMap((f) => f.pts);
  const cy = all.reduce((s, p) => s + p[1], 0) / all.length;
  const view = [0, Math.sin(t), Math.cos(t)]; // toward the viewer, a little from above
  const flat = (p) => [p[0], -p[1] * Math.cos(t) + p[2] * Math.sin(t)];
  // fit: the bounds over a whole turn, so the gem does not breathe while it spins
  const rMax = Math.max(...all.map((p) => Math.hypot(p[0], p[2])));
  const ys = all.flatMap((p) => { const r = Math.hypot(p[0], p[2]); return [-p[1] * Math.cos(t) - r * Math.sin(t), -p[1] * Math.cos(t) + r * Math.sin(t)]; });
  const y0 = Math.min(...ys), y1 = Math.max(...ys), m = OUTLINE / 2 + 1.5;
  const k = Math.min((64 - 2 * m) / (2 * rMax), (64 - 2 * m) / (y1 - y0));
  const proj = (p) => { const f = flat(p); return [32 + f[0] * k, 32 + (f[1] - (y0 + y1) / 2) * k]; };
  const shown = [];
  for (const f of raw) {
    const pts = f.pts.map(spin);
    const mid = pts.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]).map((v) => v / pts.length);
    let n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
    if (f.table ? n[1] < 0 : dot(n, sub(mid, [0, cy, 0])) < 0) n = n.map((v) => -v);
    if (dot(n, view) <= 0.02) continue;
    // tone by where the facet faces: left = lit, right = shade (light from the top-left); a table is always the light step
    const side = n[0] < LIT_CUT && !f.noLit ? 0 : n[0] > 0.3 ? 2 : 1;
    const upper = cut.upperTones ?? [0, 1, 2], lower = cut.lowerTones ?? [1, 2, 3];
    const fill = cut.tones[f.table ? 1 : n[1] > 0.08 ? upper[side] : lower[side]];
    shown.push({ d: `M${pts.map((p) => proj(p).map((v) => v.toFixed(2)).join(' ')).join('L')}Z`, fill, depth: dot(mid, view) });
  }
  shown.sort((p, q) => p.depth - q.depth);
  const rim = shown.map((s) => `<path d="${s.d}" fill="${INK}" stroke="${INK}" stroke-width="${OUTLINE}" stroke-linejoin="round"/>`).join('');
  // each facet with a thin ink seam (keeps the facets apart at 20 px); painted back to front
  const body = shown.map((s) => `<path d="${s.d}" fill="${s.fill}" stroke="${s.fill}" stroke-width="0.6" stroke-linejoin="round"/><path d="${s.d}" fill="none" stroke="${INK}" stroke-opacity="0.45" stroke-width="1" stroke-linejoin="round"/>`).join('');
  let marks = '';
  if (glint) {
    if (cut.chip) { const c = proj(spin(cut.chip)); marks += `<path d="M${c[0] - 5} ${c[1] + 1.6}L${c[0] + 3.5} ${c[1] - 2.4}L${c[0] + 6.5} ${c[1] - 1.2}L${c[0] - 2} ${c[1] + 2.8}Z" fill="${WHITE}"/>`; }
    if (cut.spark) { const s = proj(cut.spark); marks += star(s[0], s[1], 5.5, 1.3); }
  }
  if (cut.star) { const s = proj(cut.star); marks += star(s[0], s[1], 7, 1.8); } // the crown stone's star stays through the turn
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 64 64">${rim}${body}${marks}</svg>`;
}

const png = (svg) => sharp(Buffer.from(svg)).png().toBuffer();

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))) {
  const out = process.argv[2];
  if (out) fs.mkdirSync(out, { recursive: true });
  for (const v of Object.keys(CUTS)) {
    fs.writeFileSync(`client/src/assets/ui/icons/gem-crystal-${v}.png`, await png(gemSvg(v)));
    const step = CUTS[v].period / FRAMES;
    const frames = await Promise.all(Array.from({ length: FRAMES }, (_, i) => png(gemSvg(v, i * step, 64, i === 0))));
    await sharp({ create: { width: 64 * FRAMES, height: 64, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite(frames.map((input, i) => ({ input, left: i * 64, top: 0 }))).png().toFile(`client/src/assets/ui/gems/gem-spin-${v}.png`);
    if (out) fs.writeFileSync(path.join(out, `gem-${v}-256.png`), await png(gemSvg(v, 0, 256)));
  }
  console.log('wrote gem-crystal-<1|5|10|50|100>.png and gem-spin-<...>.png');
}
