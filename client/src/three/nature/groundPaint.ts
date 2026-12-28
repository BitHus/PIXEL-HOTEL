// NATURE + VILLAGE KIT 3: THE GROUND (owner 22 Dec: "town, forest, paths, style"). Paints a piece of outdoors on ONE canvas: grass in soft patches of
// four greens with painted tufts and clover, DIRT PATHS that wind (a smoothed line with a ragged grassy edge, a paler worn middle, cart tracks and
// pebbles), COBBLES (rounded stones of mixed size, for a plaza or a doorstep), and soft dark CONTACT SHADOWS under things. Snow: drifts lie on the grass
// and leave the paths and some tufts free. Colours are Endesga 32 and shades between them. The caller gives cells; `px` = texels a cell. 0 triangles.
// Shared kit: the castle town's ground is made with it; the woodland and the land may use the same strokes. Pure drawing, no Math.random, no rules.
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { tuftPixels } from '../fx/surfaceTiles.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';

export type G = CanvasRenderingContext2D;
export type Line = readonly (readonly [number, number])[];

const rgb = (n: PaletteName): [number, number, number] => {
  const h = hex(n);
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
};
/** A shade between two palette colours as CSS. */
export function between(a: PaletteName, b: PaletteName, t: number, alpha = 1): string {
  const [x, y] = [rgb(a), rgb(b)];
  return `rgba(${x.map((v, i) => Math.round(v + (y[i]! - v) * t)).join(',')},${alpha})`;
}

/** A shade between two palette colours, then `k` of the way to a third. */
function mixCss(a: PaletteName, b: PaletteName, t: number, c: PaletteName, k: number, alpha: number): string {
  const [x, y, z] = [rgb(a), rgb(b), rgb(c)];
  const v = x.map((n, i) => n + (y[i]! - n) * t).map((n, i) => Math.round(n + (z[i]! - n) * k));
  return `rgba(${v.join(',')},${alpha})`;
}

/** A smooth curve through the points (Catmull-Rom, about `per` steps a span): a path never bends in corners. Pure. */
export function windingLine(pts: Line, per = 8): [number, number][] {
  const at = (i: number): readonly [number, number] => pts[Math.max(0, Math.min(pts.length - 1, i))]!;
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const f = (n: 0 | 1): number => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3);
      out.push([f(0), f(1)]);
    }
  }
  const last = pts[pts.length - 1];
  if (last) out.push([last[0], last[1]]);
  return out;
}

/** A soft uneven blob (12 corners, rounded). */
export function blob(g: G, x: number, y: number, rx: number, ry: number, seed: number, fill: string): void {
  g.fillStyle = fill;
  g.beginPath();
  const n = 12;
  const p = (k: number): [number, number] => {
    const a = (k / n) * Math.PI * 2;
    const r = 0.74 + hash2(k % n, seed, 5) * 0.42;
    return [x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r];
  };
  const [sx, sy] = p(0);
  g.moveTo((sx + p(n - 1)[0]) / 2, (sy + p(n - 1)[1]) / 2);
  for (let k = 0; k < n; k++) {
    const [a, b] = [p(k), p(k + 1)];
    g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  g.fill();
}

/** Grass over the whole canvas (cols x rows cells): soft patches, then painted tufts (three little strokes) and clover dots. */
export function paintGrass(g: G, cols: number, rows: number, px: number, o: { snow?: boolean; dry?: boolean } = {}): void {
  // CALM GROUND 23 DEC: under snow the grass is frosted (one grey-green near the drifts), so white and deep green no longer alternate.
  g.fillStyle = o.snow ? between('green', 'steel', 0.6) : between('green', 'lime', 0.34);
  g.fillRect(0, 0, cols * px, rows * px);
  const tones = o.snow
    ? [between('green', 'steel', 0.75, 0.6), between('green', 'steel', 0.45, 0.5), between('green', 'silver', 0.5, 0.5)]
    : o.dry
    ? [between('green', 'gold', 0.4, 0.5), between('lime', 'gold', 0.5, 0.45), between('green', 'forest', 0.4, 0.4)]
    : [between('green', 'lime', 0.62, 0.55), between('green', 'forest', 0.4, 0.42), between('lime', 'butter', 0.18, 0.32), between('green', 'forest', 0.14, 0.6)];
  const n = Math.round((cols * rows) / 5);
  for (let i = 0; i < n; i++) {
    const [x, y] = [hash2(i, 1, 11) * cols * px, hash2(i, 2, 12) * rows * px];
    const r = (0.7 + hash2(i, 3, 13) * 1.9) * px;
    blob(g, x, y, r * 1.25, r * 0.85, i, tones[i % tones.length]!);
  }
  const u = Math.max(1, Math.round(px / 16));
  const [dark, light, lime] = o.snow
    ? [between('green', 'steel', 0.35), between('green', 'silver', 0.5), between('green', 'silver', 0.35)]
    : [between('green', 'forest', 0.3), between('green', 'lime', 0.72), between('green', 'lime', 0.58)];
  // SURFACES 24 DEC: fans of blades with air between them (there were three times as many little u-shapes, which read as grit), a flower now and then.
  for (let i = 0; i < cols * rows * 0.85; i++) {
    const [x, y] = [Math.floor(hash2(i, 4, 14) * cols * px), Math.floor(hash2(i, 5, 15) * rows * px)];
    const k = hash2(i, 6, 16);
    if (k < 0.88 || o.snow) tuft(g, x, y, u, k < 0.36, dark, k < 0.5 ? light : lime);
    else {
      g.fillStyle = hex(k < 0.94 ? 'white' : k < 0.97 ? 'butter' : 'rose');
      g.fillRect(x - u, y, 3 * u, u);
      g.fillRect(x, y - u, u, 3 * u);
    }
  }
}

/** One fan of grass blades (fx/surfaceTiles.ts), `u` canvas pixels a pixel. */
export function tuft(g: G, x: number, y: number, u: number, big: boolean, dark: string, light: string): void {
  for (const [dx, dy, v] of tuftPixels(big)) {
    g.fillStyle = v < 1 ? dark : light;
    g.fillRect(x + dx * u, y + dy * u, u, u);
  }
}

/** SNOW, a lying blanket (SURFACES 24 DEC: loose white blobs on grey read as clouds). White all over in one cool tone, broad shallow hollows, long low
 * wind ridges (a white crest, a blue lee) and small thawed spots with a shaded lip where frosted grass shows; `cover` 0..1 = how few spots.
 * Draw it BEFORE the paths, so the paths stay swept. */
export function paintSnow(g: G, cols: number, rows: number, px: number, cover = 0.7): void {
  g.fillStyle = between('white', 'silver', 0.5);
  g.fillRect(0, 0, cols * px, rows * px);
  const area = cols * rows;
  for (let i = 0; i < area / 16; i++) {
    const r = (1.1 + hash2(i, 27, 3) * 1.6) * px;
    blob(g, hash2(i, 25, 1) * cols * px, hash2(i, 26, 2) * rows * px, r * 1.7, r * 0.6, i, between('white', 'silver', 0.62));
  }
  const u = Math.max(1, Math.round(px / 16));
  for (let i = 0; i < area / 8; i++) {
    const [x0, y0] = [hash2(i, 31, 1) * cols * px, hash2(i, 32, 2) * rows * px];
    const len = Math.round((1 + hash2(i, 33, 3) * 1.6) * (px / u));
    const bow = (0.08 + hash2(i, 34, 4) * 0.1) * px;
    for (let k = 0; k < len; k++) {
      const t = k / len;
      const [x, y] = [Math.floor((x0 + k * u) / u) * u, Math.floor((y0 + Math.sin(t * Math.PI) * -bow + Math.sin(t * 7 + i) * 0.03 * px) / u) * u];
      const thick = Math.round(Math.sin(t * Math.PI) * 2);
      g.fillStyle = hex('white');
      g.fillRect(x, y, u, u);
      if (thick === 0) continue;
      g.fillStyle = between('white', 'silver', 1);
      g.fillRect(x, y + u, u, thick * u);
    }
  }
  const spots = Math.round(area * (1 - cover) * 0.16);
  for (let i = 0; i < spots; i++) {
    const [x, y] = [hash2(i, 21, 1) * cols * px, hash2(i, 22, 2) * rows * px];
    const r = (0.32 + hash2(i, 23, 3) * 0.55) * px;
    blob(g, x, y, r * 1.3 + 2 * u, r * 0.8 + 2 * u, i, between('silver', 'steel', 0.4)); // the lip
    blob(g, x + u, y + u, r * 1.3, r * 0.8, i, between('green', 'steel', 0.55));
    tuft(g, Math.round(x), Math.round(y), u, i % 2 === 0, between('green', 'steel', 0.3), between('green', 'silver', 0.4));
  }
}

/** Strokes a line with a ragged edge: round dabs along it, each a little off and of its own size. */
function dabs(g: G, line: Line, px: number, half: number, wob: number, seed: number, fill: string): void {
  g.fillStyle = fill;
  g.beginPath();
  let i = 0;
  for (let s = 0; s + 1 < line.length; s++) {
    const [a, b] = [line[s]!, line[s + 1]!];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.ceil(len / 0.16));
    for (let k = 0; k < n; k++, i++) {
      const t = k / n;
      const r = half * (1 - wob + hash2(i, seed, 31) * wob * 2);
      const [x, y] = [a[0] + (b[0] - a[0]) * t + (hash2(i, seed, 32) - 0.5) * half * wob, a[1] + (b[1] - a[1]) * t + (hash2(i, seed, 33) - 0.5) * half * wob];
      g.moveTo((x + r) * px, y * px);
      g.arc(x * px, y * px, r * px, 0, Math.PI * 2);
    }
  }
  g.fill();
}

/** DIRT PATHS: all lines at once (so crossings melt together), in cells, `w` = the path's width. */
export function paintPaths(g: G, paths: readonly { pts: Line; w: number }[], px: number, o: { snow?: boolean; taupe?: boolean } = {}): void {
  const lines = paths.map((p) => ({ line: windingLine(p.pts), half: p.w / 2 }));
  // Under snow the earth is frosted too: nearer the snow, so the ground stays one family.
  // `taupe` (town, 27 DEC): frozen earth is a grey brown; the steel mix below turned it pink next to the snow.
  const earth = (a: PaletteName, b: PaletteName, t: number, alpha = 1): string => (o.taupe ? (o.snow ? mixCss('tan', 'forest', 0.27 + t * 0.05, 'silver', 0.4 - t * 0.2, alpha) : mixCss(a, b, t * 0.7, 'forest', 0.36, alpha)) : o.snow ? mixCss(a, b, t, 'steel', 0.4, alpha) : mixCss(a, b, t, 'forest', 0.3, alpha)); // earth brown, not orange (24 DEC)
  const each = (extra: number, wob: number, fill: string, seed: number): void => lines.forEach((l, i) => dabs(g, l.line, px, Math.max(0.1, l.half + extra), wob, seed + i, fill));
  each(0.26, 0.1, o.snow ? between('silver', 'steel', 0.45) : between('green', 'forest', 0.5, 0.75), 1); // the dark grassy lip
  // CALM GROUND 23 DEC: the four earth tones lie close together (a worn middle, not a pale stripe).
  each(0.13, 0.1, earth('tan', 'oak', 0.8), 2);
  each(0.0, 0.08, earth('tan', 'oak', 0.3), 3);
  each(-0.32, 0.22, earth('tan', 'oak', 0.12), 4);
  each(-0.62, 0.3, earth('sand', 'tan', 0.85, 0.75), 5);
  // Pebbles, footmarks and tufts that grow in from the edge.
  const u = Math.max(1, Math.round(px / 16));
  lines.forEach((l, li) => {
    for (let s = 0; s + 1 < l.line.length; s++) {
      const [a, b] = [l.line[s]!, l.line[s + 1]!];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [nx, ny] = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
      const n = Math.ceil(len * 5);
      for (let k = 0; k < n; k++) {
        const h = hash2(s * 31 + k, li, 41);
        const side = (hash2(s * 17 + k, li, 42) - 0.5) * 2;
        const t = k / n;
        const [x, y] = [Math.round((a[0] + (b[0] - a[0]) * t + nx * side * l.half) * px), Math.round((a[1] + (b[1] - a[1]) * t + ny * side * l.half) * px)];
        if (Math.abs(side) > 0.86 && h < (o.snow ? 0.18 : 0.6)) {
          g.fillStyle = o.snow ? between('green', 'steel', 0.5) : between('green', 'lime', h);
          g.fillRect(x - u, y - 2 * u, u, 3 * u);
          g.fillRect(x + u, y - 3 * u, u, 4 * u);
        } else if (h < 0.1) {
          g.fillStyle = between('oak', 'walnut', 0.3, 0.45);
          g.fillRect(x, y + u, 3 * u, u);
          g.fillStyle = h < 0.05 ? between('silver', 'tan', 0.4) : between('steel', 'tan', 0.4);
          g.fillRect(x, y - u, 3 * u, 2 * u);
          g.fillRect(x + u, y - 2 * u, u, u);
        } else if (h > 0.93) {
          g.fillStyle = between('oak', 'walnut', 0.2, 0.35);
          g.fillRect(x, y, 4 * u, u);
        }
      }
    }
  });
}

export interface CobbleTone {
  joint: string;
  stones: readonly string[];
}
// CALM GROUND 23 DEC (vault 'Uiterlijk van andere games', top 8 nr 2): joints and stones close together, the plaza reads as ONE warm grey floor.
// SURFACES 24 DEC: real grey stone (the orange ones jumped out); a little warm or cool per stone.
const grey = (t: number, warm: number): string => mixCss('steel', 'silver', t, 'tan', warm, 1);
export const COBBLE_WARM: CobbleTone = { joint: mixCss('slate', 'steel', 0.25, 'tan', 0.35, 1), stones: [grey(0.55, 0.3), grey(0.7, 0.26), grey(0.4, 0.34), grey(0.62, 0.4), grey(0.8, 0.3)] };
export const COBBLE_GREY: CobbleTone = { joint: mixCss('slate', 'steel', 0.1, 'tan', 0.25, 1), stones: [grey(0.2, 0.25), grey(0.1, 0.3), grey(0.3, 0.32), grey(0.4, 0.24)] };

/** One rounded cobble: a shaded foot, the stone, a lit crown to the top-left. */
export function cobble(g: G, x: number, y: number, rx: number, ry: number, a: number, fill: string): void {
  const el = (dx: number, dy: number, k: number, f: string): void => {
    g.fillStyle = f;
    g.beginPath();
    g.ellipse(x + dx, y + dy, rx * k, ry * k, a, 0, Math.PI * 2);
    g.fill();
  };
  el(0, 0, 0.97, fill);
  el(0, 0, 0.97, 'rgba(38,43,68,0.26)');
  el(-0.06 * rx, -0.08 * ry, 0.86, fill);
  el(-0.18 * rx, -0.22 * ry, 0.56, 'rgba(255,255,255,0.13)');
}

/** COBBLES wherever `inside(x, y)` (cells) says so: rows of rounded stones, each off its row a bit; loose stones thin out where `edge` is small. */
export function paintCobbles(g: G, box: readonly [number, number, number, number], px: number, tone: CobbleTone, inside: (x: number, y: number) => number, size = 0.4, seed = 1): void {
  const [x0, y0, x1, y1] = box;
  let r = 0;
  for (let y = y0; y < y1; y += size * 0.86, r++)
    for (let x = x0 + (r % 2 ? size / 2 : 0), c = 0; x < x1; x += size, c++) {
      const h = hash2(c, r, seed);
      const [cx, cy] = [x + (h - 0.5) * size * 0.22, y + (hash2(r, c, seed + 1) - 0.5) * size * 0.2];
      if (inside(cx, cy) < hash2(c, r, seed + 2)) continue;
      const k = 0.4 + hash2(c, r, seed + 3) * 0.1;
      cobble(g, cx * px, cy * px, size * k * 1.08 * px, size * k * 0.92 * px, h * 0.8 - 0.4, tone.stones[Math.floor(hash2(r, c, seed + 4) * tone.stones.length)]!);
    }
}

/** FLAGSTONES (27 DEC): big flat stones of uneven shape that fit together (a honeycomb with every corner pushed about), whole stones only, so the edge is
 * ragged by itself. `inside(x, y)` (cells) says how surely a stone lies there (0..1). Flat and close in tone: a way to walk on, quiet under stalls and people. */
export function paintFlags(g: G, box: readonly [number, number, number, number], px: number, stones: readonly string[], inside: (x: number, y: number) => number, size = 0.8, seed = 1): void {
  const [x0, y0, x1, y1] = box;
  const h = size * 0.74;
  // Use world indices for the jitter and wear, so adjoining road boxes agree at crossings.
  const col = Math.round(x0 / size);
  const row = Math.round(y0 / h);
  const corner = (i: number, j: number): [number, number] => [
    x0 + (i * size) / 2 + (hash2(i + col * 2, j + row, seed) - 0.5) * size * 0.34,
    y0 + j * h + ((i + j + row) % 2 ? -0.13 : 0.13) * size + (hash2(j + row, i + col * 2, seed + 1) - 0.5) * h * 0.36,
  ];
  for (let r = 0; y0 + r * h < y1; r++)
    for (let c = 0; x0 + c * size < x1; c++) {
      const i = c * 2 + ((r + row) & 1);
      const pts = [corner(i, r), corner(i + 1, r), corner(i + 2, r), corner(i + 2, r + 1), corner(i + 1, r + 1), corner(i, r + 1)];
      const [cx, cy] = [pts.reduce((a, p) => a + p[0], 0) / 6, pts.reduce((a, p) => a + p[1], 0) / 6];
      if (inside(cx, cy) <= hash2(c + col, r + row, seed + 2)) continue;
      const tone = stones[Math.floor(hash2(r + row, c + col, seed + 4) * stones.length)]!;
      pavingStone(g, pts, cx, cy, px, tone, hash2(c + col, r + row, seed + 7));
    }
}

/** A worn bevel facing the same light on both straight streets and curved courses.
 * The lighter lip breaks at the most weathered corner. All passes bake into the ground. */
export function pavingStone(g: G, pts: Line, cx: number, cy: number, px: number, tone: string, wear: number): void {
  const count = pts.length;
  const chip = Math.floor(wear * count);
  const layer = (scale: number, dx: number, dy: number, colour: string): void => {
    g.fillStyle = colour;
    g.beginPath();
    pts.forEach(([x, y], i) => {
      const prev = pts[(i + count - 1) % count]!;
      const next = pts[(i + 1) % count]!;
      const round = i === chip ? 0.38 : 0.17;
      const u = (cx + (x - cx) * scale) * px + dx;
      const v = (cy + (y - cy) * scale) * px + dy;
      const k = round * scale * px;
      const sx = u + (prev[0] - x) * k;
      const sy = v + (prev[1] - y) * k;
      if (i === 0) g.moveTo(sx, sy);
      else g.lineTo(sx, sy);
      g.quadraticCurveTo(u, v, u + (next[0] - x) * k, v + (next[1] - y) * k);
    });
    g.closePath();
    g.fill();
  };
  layer(0.97, 0, 0, 'rgba(38,43,68,0.46)');
  layer(0.91, -0.45, -0.8, tone);
  g.fillStyle = 'rgba(255,255,255,0.27)';
  g.fill();
  layer(0.81, 0, -0.14, tone);
  // A short split in the grain, with a bright edge, on scattered stones only.
  if (wear < 0.3) {
    const x = Math.round((cx - 0.1 + wear * 0.36) * px);
    const y = Math.round((cy - 0.06 + wear * 0.32) * px);
    const w = Math.round((0.08 + wear * 0.22) * px);
    g.fillStyle = 'rgba(38,43,68,0.19)';
    g.fillRect(x, y, w, 1);
    g.fillRect(x + w, y - 1, 2, 1);
    g.fillStyle = 'rgba(255,255,255,0.2)';
    g.fillRect(x, y + 1, w - 1, 1);
  }
}

/** A ring of cobbles laid in circles round (x, y) (cells) from r0 to r1: the round plaza. */
export function paintRingCobbles(g: G, x: number, y: number, r0: number, r1: number, px: number, tone: CobbleTone, size = 0.42, seed = 1): void {
  g.fillStyle = tone.joint;
  g.beginPath();
  g.arc(x * px, y * px, r1 * px, 0, Math.PI * 2);
  g.arc(x * px, y * px, r0 * px, 0, Math.PI * 2, true);
  g.fill();
  let i = 0;
  for (let r = r0 + size / 2; r <= r1 - size * 0.4; r += size * 0.92, i++) {
    const n = Math.round((Math.PI * 2 * r) / size);
    for (let k = 0; k < n; k++) {
      const h = hash2(k, i, seed);
      const a = ((k + (i % 2) * 0.5 + (h - 0.5) * 0.18) / n) * Math.PI * 2;
      const s = 0.44 + hash2(i, k, seed + 1) * 0.07;
      cobble(g, (x + Math.cos(a) * r) * px, (y + Math.sin(a) * r) * px, size * s * px, size * s * 1.02 * px, a + Math.PI / 2, tone.stones[Math.floor(hash2(k, i, seed + 2) * tone.stones.length)]!);
    }
  }
}

/** A soft dark contact shadow round a rectangle of cells (a house, a stall): `reach` cells wide, darkest at the foot. */
export function paintFoot(g: G, c: number, r: number, w: number, d: number, px: number, reach = 0.45, dark = 0.34): void {
  const n = 9;
  for (let i = n; i >= 1; i--) {
    const e = (reach * i) / n;
    g.fillStyle = `rgba(38,43,68,${(dark / n) * 1.15})`;
    g.beginPath();
    const rad = e * px;
    const [x0, y0, x1, y1] = [(c - e) * px, (r - e) * px, (c + w + e) * px, (r + d + e) * px];
    g.moveTo(x0 + rad, y0);
    g.arcTo(x1, y0, x1, y1, rad);
    g.arcTo(x1, y1, x0, y1, rad);
    g.arcTo(x0, y1, x0, y0, rad);
    g.arcTo(x0, y0, x1, y0, rad);
    g.closePath();
    g.fill();
  }
}

/** A soft round shadow (a tree's foot, a barrel, a lamp). */
export function paintSpot(g: G, x: number, y: number, r: number, px: number, dark = 0.3): void {
  const n = 10;
  for (let i = n; i >= 1; i--) {
    g.fillStyle = `rgba(38,43,68,${dark / n})`;
    g.beginPath();
    g.ellipse(x * px, y * px, (r * i * px) / n, (r * i * px) / n, 0, 0, Math.PI * 2);
    g.fill();
  }
}
