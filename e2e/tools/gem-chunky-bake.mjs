// GEM 22 DEC (owner: 'the gem next to the gem number is not great'): the ONE currency gem, an original chunky hex brilliant drawn as
// flat vector facets (no WebGL): wide table, three front crown facets, three front pavilion facets to a point, a thick ink outline,
// navy / sky / cyan from the palette plus ONE white glint and a small spark. Read at 20 to 32 px.
// Usage: node e2e/tools/gem-chunky-bake.mjs [outDir]
// Writes client/src/assets/ui/icons/gem-crystal-1.png (64 x 64, the resting icon of every gem surface: ui/gemCrystal.ts) and
// client/src/assets/ui/gems/gem-spin-1.png (768 x 64, 12 frames over one facet period of 60 degrees: ui/gemSpin.ts).
// With outDir: also gem-256.png (a big look for sheets). Colours are Endesga 32 (shared/src/palette.ts); edges are anti-aliased
// like the other baked charms (skin.css GEM R2: never pixelated).
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const INK = '#181425', NAVY = '#124e89', SKY = '#0099db', CYAN = '#2ce8f5', WHITE = '#ffffff';
export const GEM = { sides: 6, table: 0.6, crownY: 0.44, tipY: -1.3, tiltDeg: 27, outline: 5.2, frames: 12 };

const rad = (d) => (d * Math.PI) / 180;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };

/** One frame as SVG text; `turn` in degrees (0 = a facet faces the viewer), `px` = the picture size. */
export function gemSvg(turn, px = 64, glint = true) {
  const N = GEM.sides, t = rad(GEM.tiltDeg);
  // vertices at 0, 60, 120 ...: a flat facet (not an edge) faces the viewer at turn 0, so the front reads light / mid / dark
  const ring = (r, y) => Array.from({ length: N }, (_, i) => { const a = rad(turn) + (i / N) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  const top = ring(GEM.table, GEM.crownY), gir = ring(1, 0), tip = [0, GEM.tipY, 0];
  const faces = [{ pts: top, kind: 'table' }];
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    faces.push({ pts: [top[i], gir[i], gir[j], top[j]], kind: 'crown' });
    faces.push({ pts: [gir[i], tip, gir[j]], kind: 'pav' });
  }
  const view = [0, Math.sin(t), Math.cos(t)]; // toward the viewer, a little from above
  // screen: x right, y down; the whole gem is fitted into the picture with a margin for the outline
  const sy0 = -GEM.crownY * Math.cos(t) - GEM.table * Math.sin(t), sy1 = -GEM.tipY * Math.cos(t);
  const m = GEM.outline / 2 + 1.5, k = Math.min((64 - 2 * m) / 2, (64 - 2 * m) / (sy1 - sy0));
  const proj = (p) => [32 + p[0] * k, 32 + (-p[1] * Math.cos(t) + p[2] * Math.sin(t) - (sy0 + sy1) / 2) * k];
  const shown = [];
  for (const f of faces) {
    const mid = f.pts.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0]).map((v) => v / f.pts.length);
    let n = unit(cross(sub(f.pts[1], f.pts[0]), sub(f.pts[2], f.pts[0])));
    if (dot(n, sub(mid, [0, -0.2, 0])) < 0) n = n.map((v) => -v);
    if (dot(n, view) <= 0.02) continue;
    // tone by where the facet faces: left = lit, right = shade (light from the top-left); the table is always the bright mid
    const side = n[0] < -0.3 ? 0 : n[0] > 0.3 ? 2 : 1;
    const fill = f.kind === 'table' ? CYAN : f.kind === 'crown' ? [WHITE, CYAN, SKY][side] : [CYAN, SKY, NAVY][side];
    shown.push({ d: `M${f.pts.map((p) => proj(p).map((v) => v.toFixed(2)).join(' ')).join('L')}Z`, fill, kind: f.kind });
  }
  const body = shown.map((s) => `<path d="${s.d}" fill="${s.fill}" stroke="${s.fill}" stroke-width="0.6" stroke-linejoin="round"/>`).join('');
  const rim = shown.map((s) => `<path d="${s.d}" fill="${INK}" stroke="${INK}" stroke-width="${GEM.outline}" stroke-linejoin="round"/>`).join('');
  // thin ink seams between the facets keep them apart at 20 px
  const seams = shown.map((s) => `<path d="${s.d}" fill="none" stroke="${INK}" stroke-opacity="0.45" stroke-width="1" stroke-linejoin="round"/>`).join('');
  // the glint: a slanted white chip on the table's left, and a four-point spark on the right shoulder
  const c = proj([-GEM.table * 0.42, GEM.crownY, -0.02]);
  const chip = glint ? `<path d="M${c[0] - 5} ${c[1] + 1.6}L${c[0] + 3.5} ${c[1] - 2.4}L${c[0] + 6.5} ${c[1] - 1.2}L${c[0] - 2} ${c[1] + 2.8}Z" fill="${WHITE}"/>` : '';
  const s = proj([0.36, GEM.crownY * 0.3, 0.8]);
  const spark = glint ? `<path d="M${s[0]} ${s[1] - 5.5}L${s[0] + 1.3} ${s[1] - 1.3}L${s[0] + 5.5} ${s[1]}L${s[0] + 1.3} ${s[1] + 1.3}L${s[0]} ${s[1] + 5.5}L${s[0] - 1.3} ${s[1] + 1.3}L${s[0] - 5.5} ${s[1]}L${s[0] - 1.3} ${s[1] - 1.3}Z" fill="${WHITE}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 64 64">${rim}${body}${seams}${chip}${spark}</svg>`;
}

const png = (svg) => sharp(Buffer.from(svg)).png().toBuffer();

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))) {
  const out = process.argv[2];
  fs.writeFileSync('client/src/assets/ui/icons/gem-crystal-1.png', await png(gemSvg(0)));
  const step = 360 / GEM.sides / GEM.frames;
  const frames = await Promise.all(Array.from({ length: GEM.frames }, (_, i) => png(gemSvg(i * step, 64, i === 0))));
  await sharp({ create: { width: 64 * GEM.frames, height: 64, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(frames.map((input, i) => ({ input, left: i * 64, top: 0 }))).png().toFile('client/src/assets/ui/gems/gem-spin-1.png');
  if (out) { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'gem-256.png'), await png(gemSvg(0, 256))); }
  console.log('wrote gem-crystal-1.png, gem-spin-1.png');
}
