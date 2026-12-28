// The FACE pieces, one builder per id (fixed colours a, b = the clothing icon colours). REMADE 24 DEC for doll D: every piece is bent over the
// round head (headWrap.ts) and has what holds it on: temples, a strap, a knot behind. They were flat plates in front of the face.
// Rank ladder: rarityFx.ts. Budget 80 triangles for a set piece.
import type { PaletteName } from '@pixel-hotel/shared';
import type { BlockyBuilder } from './builder.ts';
import { blade, button, feather, patch, raised } from './clothKit.ts';
import { headBack, headBand, headStops, maskHalf, onHead, pin, rim } from './headWrap.ts';
import { faceLines } from './proportions.ts';
import { glintGeo } from './rarityFx.ts';
import { oval } from './shapes.ts';

type F = BlockyBuilder;
type Piece = (f: F, a: PaletteName, b: PaletteName) => void;
const PI = Math.PI;
/** Stations round the whole head, and on one side of it from s0 to the middle of the back. */
const all = (f: F): number[] => {
  const q = [...headStops(f.P), headBack(f.P)];
  return [...[...q].reverse().map((s) => -s), ...q];
};
const half = (f: F, s0: number, sx = 1): number[] => [s0, ...headStops(f.P).filter((s) => s > s0 + 0.03), headBack(f.P)].map((s) => s * sx);
/** The knot of a strap or cloth on the head at (s, y) and its loose ends. */
function knot(f: F, c: PaletteName, s: number, y: number, ends: readonly (readonly [number, number])[], size = 0.05): void {
  const { p, n } = onHead(f.P, s, y, 0.02);
  f.ball('head', size, c, p.x, p.y, p.z, 1, 0.9, 0.9, 1);
  const ry = Math.atan2(n.x, n.z);
  for (const [rz, len] of ends) f.add('head', blade(len * 0.5, len, 0.016, 1, 0.75), c, p.x, p.y, p.z, { ry, rz, rx: 0.25 });
}

export const FACE_PIECES: Record<string, Piece> = {
  // common (gold + sky): round brass rims round the eyes, a bridge, a sky glint, temples running back along the head
  spectacles: (f, a, b) => {
    const L = faceLines(f.P);
    const z = f.P.headD / 2 + 0.03;
    for (const sx of [-1, 1]) {
      f.add('head', rim(0.09, 0.066, 0.03, 8), a, sx * L.eyeX, L.eyeY, z, { kind: 'metal' });
      f.add('head', oval(0.03, 0.03, 4), b, sx * L.eyeX - 0.045, L.eyeY + 0.045, z + 0.003);
      headBand(f, a, [0.235, 0.329, 0.478, 0.74].map((s) => s * sx), () => L.eyeY + 0.033, () => L.eyeY + 0.006, { g: 0.018, kind: 'metal', rim: false });
    }
    f.box('head', L.eyeX * 2 - 0.16, 0.022, 0.022, a, 0, L.eyeY + 0.022, z - 0.01, { s: 0, kind: 'metal' });
  },
  // common (outline + walnut): a domed leather patch over the right eye, its strap slanting right round the head
  eye_patch: (f, a, b) => {
    const L = faceLines(f.P);
    const end = headBack(f.P);
    const mid = (s: number): number => L.eyeY + 0.125 - 0.1 * Math.cos(((s - 0.22) / end) * PI);
    headBand(f, b, all(f), (s) => mid(s) + 0.017, (s) => mid(s) - 0.017, { g: 0.012 });
    pin(f, raised([[-0.03, -0.085], [0.03, -0.085], [0.075, -0.035], [0.08, 0.035], [0.045, 0.07], [-0.045, 0.07], [-0.08, 0.035], [-0.075, -0.035]], 0.03, 0.03), a, L.eyeX + 0.012, L.eyeY, { out: 0.014 });
    pin(f, button(0.018, 0.012, 6), 'gold', L.eyeX + 0.012, L.eyeY + 0.005, { out: 0.044, kind: 'metal' });
  },
  // common (red + cream): a big cloth tied over nose and mouth: one point down over the chest, tied behind, cream dots
  kerchief_mask: (f, a, b) => {
    const L = faceLines(f.P);
    const end = headBack(f.P);
    const hi = (s: number): number => L.eyeY - 0.068 + 0.05 * Math.min(1, Math.abs(s) / 0.6) ** 2;
    const lo = (s: number): number => -0.09 + 0.27 * Math.min(1, Math.abs(s) / 0.7) ** 1.1 - 0.05 * Math.max(0, (Math.abs(s) - 0.62) / 0.55);
    headBand(f, a, [...all(f).slice(0, 7), 0, ...all(f).slice(7)], hi, lo, { g: 0.018, rows: [0, 0.5, 1], hang: 0.13 });
    for (const [s, y] of [[-0.13, 0.09], [0.12, 0.075], [0.0, 0.03], [-0.27, 0.13], [0.27, 0.125], [0.0, 0.115]] as const) pin(f, oval(0.034, 0.034, 5), b, s, y, { out: 0.03, hang: 0.13 });
    knot(f, a, end, 0.17, [[2.6, 0.2], [-2.6, 0.17]]);
  },
  // rare (gold + cyan), SHEEN: one big gold rim with a bright glass edge, a chain of links looping back over the cheek
  monocle: (f, a, b) => {
    const L = faceLines(f.P);
    const z = f.P.headD / 2 + 0.034;
    f.add('head', rim(0.106, 0.074, 0.036, 10), a, L.eyeX, L.eyeY, z, { kind: 'metal' });
    f.add('head', oval(0.044, 0.032, 5), b, L.eyeX - 0.045, L.eyeY + 0.05, z + 0.003, { kind: 'sheen' });
    const chain = (s: number): number => L.eyeY - 0.03 - 0.075 * Math.sin(Math.min(1, (s - 0.26) / 0.44) * PI);
    headBand(f, a, [0.25, 0.329, 0.4, 0.478, 0.6, 0.7], (s) => chain(s) + 0.011, (s) => chain(s) - 0.011, { g: 0.016, kind: 'metal', rim: false });
    pin(f, button(0.026, 0.02, 6), a, 0.7, L.eyeY - 0.03, { kind: 'metal' });
  },
  // ultra rare (plum + gold), TWINKLE: a feast mask with real eye holes, swept wing tips, a gold brow, a fan of plumes from the temple
  half_mask: (f, a, b) => {
    const L = faceLines(f.P);
    const [ex, ey] = [L.eyeX, L.eyeY];
    for (const sx of [1, -1] as const) {
      maskHalf(f, a, sx, [ex, ey], [0.062, 0.066], [[0.52, ey + 0.2], [0.33, ey + 0.135], [ex, ey + 0.115], [0, ey + 0.075], [0, ey - 0.03], [0.07, ey - 0.09], [ex + 0.03, ey - 0.105], [0.32, ey - 0.075]], { g: 0.02 });
      const brow = (s: number): number => ey + 0.078 + 0.125 * (Math.abs(s) / 0.52) ** 1.3;
      headBand(f, b, [0, 0.18, 0.329, 0.52].map((s) => s * sx), (s) => brow(s) + 0.016, (s) => brow(s) - 0.012, { g: 0.032, kind: 'metal' });
      headBand(f, 'outline', half(f, 0.5, sx), () => ey + 0.165, () => ey + 0.135, { g: 0.008, rim: false });
    }
    const { p } = onHead(f.P, -0.4, ey + 0.16, 0.02);
    for (const [c, rz, len, w] of [['orchid', 0.95, 0.4, 0.13], ['magenta', 0.5, 0.5, 0.14], ['orchid', 0.08, 0.42, 0.12]] as const) f.add('head', feather(len, w, 0.026, -0.7, [0.3, 0.9, 1, 0.7, 0]), c, p.x, p.y, p.z, { rz: rz + 0.35, ry: -0.3 });
    pin(f, raised([[0, -0.045], [0.034, 0], [0, 0.045], [-0.034, 0]], 0.03, 0.014, 0.8), b, -0.4, ey + 0.15, { out: 0.03, kind: 'metal' });
    f.add('head', glintGeo(0.05, 30), 'white', p.x - 0.2, p.y + 0.36, p.z, { kind: 'spark' });
    f.add('head', glintGeo(0.045, 31), 'white', 0.43, ey + 0.24, 0.2, { kind: 'spark' });
  },
  // common (butter + tan): a straw held in the corner of the mouth, pointing out past the cheek, a grain head on its tip
  chewing_straw: (f, a, b) => {
    const L = faceLines(f.P);
    const [x0, y0, z0] = [0.03, L.mouthY, f.P.headD / 2 - 0.01];
    const d: [number, number, number] = [0.87, 0.1, 0.48];
    const len = 0.36;
    const ry = -Math.atan2(d[2], d[0]);
    const at = (k: number): [number, number, number] => [x0 + d[0] * k, y0 + d[1] * k, z0 + d[2] * k];
    f.box('head', len, 0.026, 0.026, a, ...at(len / 2), { s: 0, ry, rz: 0.1 });
    for (const [k, r] of [[0, 0], [0.028, 0.5], [0.028, -0.5]] as const) f.add('head', blade(0.05, 0.11, 0.02), b, ...at(len - 0.02 + k), { ry, rz: -PI / 2 + 0.1 + r });
  },
  // rare (orange + cyan), SHEEN: two deep copper rims, a bridge, a broad leather strap round the head with a copper hinge at each temple
  dust_goggles: (f, a, b) => {
    const L = faceLines(f.P);
    const z = f.P.headD / 2 + 0.05;
    for (const sx of [-1, 1]) {
      f.add('head', rim(0.112, 0.076, 0.07, 9), a, sx * L.eyeX, L.eyeY, z, { kind: 'metal' });
      f.add('head', oval(0.046, 0.036, 5), b, sx * L.eyeX - 0.046, L.eyeY + 0.052, z + 0.003, { kind: 'sheen' });
      headBand(f, 'walnut', half(f, 0.25, sx), () => L.eyeY + 0.04, () => L.eyeY - 0.035, { g: 0.014 });
      const { p } = onHead(f.P, sx * 0.55, L.eyeY, 0.02);
      f.box('head', 0.075, 0.1, 0.1, a, p.x + sx * 0.012, p.y, p.z, { r: 0.03, s: 1, kind: 'metal' });
      f.box('head', 0.08, 0.05, 0.05, 'walnut', p.x + sx * 0.05, p.y, p.z, { r: 0.018, s: 0 });
    }
    f.box('head', 0.12, 0.04, 0.03, a, 0, L.eyeY + 0.012, z - 0.022, { s: 0, kind: 'metal' });
  },
  // ultra rare (steel + cyan), TWINKLE + GLOW: a silver mask with glowing rims round real eye holes, swept points at the temples
  moon_mask: (f, a, b) => {
    const L = faceLines(f.P);
    const [ex, ey] = [L.eyeX, L.eyeY];
    for (const sx of [1, -1] as const) {
      maskHalf(f, a, sx, [ex, ey], [0.066, 0.07], [[0.47, ey + 0.05], [0.36, ey + 0.13], [ex, ey + 0.145], [0, ey + 0.1], [0, ey - 0.04], [0.09, ey - 0.095], [ex + 0.05, ey - 0.105], [0.36, ey - 0.06]], { g: 0.02, kind: 'metal' });
      f.add('head', rim(0.086, 0.064, 0.03, 8), b, sx * ex, ey, f.P.headD / 2 + 0.034, { kind: 'glow' });
      headBand(f, 'dusk', half(f, 0.42, sx), () => ey + 0.065, () => ey + 0.03, { g: 0.01, rim: false });
    }
    // two swept silver points at the temples: the mask's own shape (no moon or other symbol, owner 24 Dec)
    for (const sx of [1, -1] as const) {
      const { p } = onHead(f.P, sx * 0.62, ey + 0.09, 0.02);
      f.add('head', blade(0.11, 0.36, 0.022, 1, 0.3), 'silver', p.x, p.y, p.z - 0.02, { rz: -sx * 0.95, ry: -sx * 0.35, kind: 'metal' });
    }
    f.add('head', glintGeo(0.045, 73), 'white', 0.42, ey + 0.2, 0.2, { kind: 'spark' });
    f.add('head', glintGeo(0.055, 71), 'white', -0.5, ey + 0.32, 0.05, { kind: 'spark' });
  },
  // A deep folded kerchief, tied past the cheek so the knot reads from the front.
  grit_kerchief: (f, a, b) => {
    const eye = faceLines(f.P).eyeY;
    const hi = (s: number): number => eye - 0.068 + 0.028 * Math.min(1, Math.abs(s) / 0.7);
    const lo = (s: number): number => -0.087 + 0.139 * Math.min(1, Math.abs(s) / 0.53);
    headBand(f, a, [...all(f), 0].sort((x, y) => x - y), hi, lo, { g: 0.027, hang: 0.1, rim: false });
    headBand(f, a, [-0.5, -0.3, 0, 0.3, 0.5], hi, s => hi(s) - 0.069 + 0.055 * Math.abs(s),
      { g: 0.041, hang: 0.1, rim: false });
    const { p } = onHead(f.P, 0.6, 0.121, 0.04);
    f.ball('head', 0.074, b, p.x, p.y, p.z, 1, 0.92, 1, 1);
    for (const [rz, len] of [[-1.29, 0.206], [-2.64, 0.247]] as const) {
      f.add('head', blade(0.132, len, 0.024, 1, 0.69), b, p.x, p.y, p.z, { rz, ry: 0.35 });
    }
  },
  // gold (white + night), TWINKLE: a bone mask over the whole face, two deep hollow eyes with a cold light, a stitched mouth, dark horns
  hollow_mask: (f, a, b) => {
    const L = faceLines(f.P);
    const [ex, ey] = [L.eyeX, L.eyeY];
    const hi = (s: number): number => ey + 0.235 - 0.13 * (Math.abs(s) / 0.46) ** 2;
    const lo = (s: number): number => 0.012 + 0.15 * (Math.abs(s) / 0.46) ** 2;
    headBand(f, a, [-0.478, -0.329, -0.18, 0.18, 0.329, 0.478], hi, lo, { g: 0.028, rows: [0, 1], hang: 0.1, rim: false });
    for (const sx of [-1, 1]) {
      pin(f, oval(0.15, 0.17, 6), b, sx * ex, ey + 0.005, { out: 0.036 });
      pin(f, oval(0.055, 0.055, 4), 'cyan', sx * ex, ey - 0.01, { out: 0.04, kind: 'glow' });
      const { p } = onHead(f.P, sx * 0.36, ey + 0.17, 0.0);
      f.spike('head', 0.12, 0.27, 0.12, 'dusk', p.x, p.y - 0.02, p.z, { rz: -sx * 0.75 });
      f.spike('head', 0.085, 0.3, 0.085, 'dusk', p.x + sx * 0.135, p.y + 0.115, p.z, { rz: sx * 0.12 });
      f.add('head', glintGeo(0.05, sx < 0 ? 91 : 92), 'white', p.x + sx * 0.12, p.y + 0.46, p.z, { kind: 'spark' });
    }
    pin(f, patch(0.2, 0.024, 0.004), b, 0, L.mouthY - 0.012, { out: 0.032 });
  },
};
