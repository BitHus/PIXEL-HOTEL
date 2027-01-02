// WEAPONS IN THE HAND (28 Dec): the shapes of shared/data/weapons.json, one set of parts for the bag picture (iconBakeList.ts) AND the thing in the
// doll's fist (people/held3d.ts), in the family of the forged tools (toolTiers3d.ts: chunky heads, thick wrapped hafts, iron collars).
// Old and worn, no emblems: a weapon is told by its OUTLINE first, then by the one colour of its binding (red, blue, green, purple) and its brass.
// THE LADDER (owner 29 Dec, rare must look rare): common = plain iron and wood with ONE colour; rare = gilded, with a crystal in it; ultra rare = a big
// outline of its own, an edge that gives light, and WEAPON_AURA (glow, motes, a ribbon on the blow: people/weaponAura3d.ts).
// Built upright along +y, the working edge at +x; the fist closes at y = WEAPON_FIST.
import type { WeaponId } from '@pixel-hotel/shared';
import { C, type V3 } from './charmGeo.ts';
import { block, col, cutSq, leaf, ngon, sleeve } from './toolGeo.ts';
import { blade as strips } from './swords3d.ts';
import { swordParts, put, type ToolPart } from './toolTiers3d.ts';

/** Where the fist closes (tool units): the middle of the binding. */
export const WEAPON_FIST = -0.68;
/** A spear is held low, so its butt clears the coat and the point is well out in front. */
export const SPEAR_FIST = -1.1;

/** The icon's own palette colours (2 Jan, art-src/ui-icons/iconen1-01jan/weapons.py), the same in the world. */
const GOLD = C.amber;
const RED = C.wine;
const BLUE = C.navy;
const GREEN = C.green;
const PURPLE = C.plum;
const IRON = C.slate;
const STEEL = C.steel;
const EDGE = C.silver;
const DARK = C.night;
const BONE = C.cream;
/** Moonlight: an edge that is a lamp itself. */
const MOON = C.cyan;
const ASH = C.sand;
const EBONY = C.walnut;
const truly = (q: ToolPart): ToolPart => ({ ...q, world: q.c });
const as = (world: string, q: ToolPart): ToolPart => ({ ...q, world });
const p = (c: string, geo: ToolPart['geo'], at?: V3, r?: V3, glow?: number): ToolPart => truly(put(geo, c, at, r, glow));

/** The leather or cord binding round the fist, on a haft `r` thick: its grooves still stand clear of the wood. */
const binding = (h: string, r: number, y0 = -0.98, y1 = -0.38): ToolPart => ({ ...p(h, sleeve(y0, y1, cutSq(0.6), y1 > -0.2 ? 5 : 3, (_y, ridge) => r * (ridge ? 1.3 : 1.12))), on: 'grip' });
/** Long enough to show above the fist: on the hafted ones this is where the colour is. */
const LONG = [-0.98, 0.1] as const;
/** A slim haft with an iron (or gilded) butt. */
const haft = (y0: number, y1: number, r: number, butt: string, wood: string = ASH): ToolPart[] => [
  { ...p(wood, col([[y0 + 0.1, r, r, 0.85], [y1, r * 0.94, r * 0.94, 1.05]], cutSq(0.6), { hollow: true, crease: 1 })), on: 'shaft' },
  p(butt, col([[y0, r * 0.9, r * 0.9, 0.7], [y0 + 0.05, r * 1.35, r * 1.35, 0.95], [y0 + 0.17, r * 1.35, r * 1.35, 1.1], [y0 + 0.22, r, r, 1.25]], cutSq(0.6))),
];
const collar = (h: string, y: number, r: number, tall = 0.12): ToolPart =>
  p(h, col([[y - tall / 2, r * 0.86, r * 0.86, 0.75], [y - tall / 4, r, r, 1], [y + tall / 4, r, r, 1.1], [y + tall / 2, r * 0.86, r * 0.86, 1.25]], cutSq(0.62)));
const pommel = (h: string, y: number, r: number): ToolPart => p(h, col([[y - r, r * 0.5, r * 0.5, 0.75], [y - r * 0.4, r, r * 0.92, 0.95], [y + r * 0.4, r, r * 0.92, 1.1], [y + r, r * 0.6, r * 0.6, 1.2]], ngon(8), { crease: 0.9 }));
/** A cut crystal: six sides, a flat table; it lights up a little by itself. `r` turns it out of the picture plane. */
const gem = (hue: string, at: V3, size: number, glow = 0.45, r?: V3): ToolPart =>
  p(hue, col([[-size, 0.012, 0.012, 0.75], [-size * 0.1, size * 0.8, size * 0.8, 1], [size, size * 0.3, size * 0.3, 1.35]], ngon(6), { crease: 0.1 }), at, r, glow);
/** A flat blade both sides alike: rows of [y, half width], lit on the left of its ridge, shaded on the right. */
const leafBlade = (rows: readonly (readonly [number, number])[], t: number): ToolPart[] =>
  strips(rows.map(([y, w]) => [y, -w, w] as const), [[0, 0], [0.22, t], [0.5, t * 1.5], [0.72, t], [1, 0]], [C.white, EDGE, IRON, STEEL]).map(truly);
/** Something flat that sticks out to both sides: points [x, foot, top] from the middle outward, for the right side; mirrored for the left. */
const wings = (pts: readonly (readonly [number, number, number])[], face: string, back: string, t: number): ToolPart[] =>
  ([1, -1] as const).map((s) => {
    const col3 = (k: 0 | 1 | 2) => pts.map(([x, y0, y1], i) => [s * x, k === 0 ? y0 : k === 2 ? y1 : (y0 + y1) / 2, k === 1 && i < pts.length - 1 ? t : 0.012] as const);
    const rows = [col3(0), col3(1), col3(2)];
    return p(s > 0 ? face : back, leaf(s > 0 ? rows.reverse() : rows, 'lr', { crease: 0.6 }));
  });

export interface WeaponAuraSpec {
  /** The two ends of what cuts (the ribbon hangs between them), and how far the motes stray. */
  readonly inner: readonly [number, number];
  readonly outer: readonly [number, number];
  readonly spread: number;
  /** The radius of the glow. */
  readonly glow: number;
  readonly color: string;
  readonly deep: string;
}
/** Only ultra rare and legendary weapons (tool units; held3d.ts weaponAuraOf turns them into the hand's). */
export const WEAPON_AURA: Readonly<Partial<Record<WeaponId, WeaponAuraSpec>>> = {
  gravemoon_axe: { inner: [0, 0.1], outer: [0, 1.66], spread: 0.9, glow: 1.7, color: '#5fdcf0', deep: '#7b4fa8' },
};

/** An axe head to side `s`: upright rows of points [x, foot, top] from the eye out, then the ground edge, bowed out by `bow`. */
function axeHead(s: 1 | -1, eye: readonly [number, number, number], mid: readonly [number, number, number], grind: readonly [number, number, number], edge: readonly [number, number, number], bow: number, face: string, rim: string, N = 6): ToolPart[] {
  const row = (r: readonly [number, number, number], half: number, curve: number, shade: number) => Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N;
    return [s * (r[0] + curve * (1 - (2 * t - 1) ** 2)), r[1] + (r[2] - r[1]) * t, half, shade * (0.9 + 0.2 * t)] as const;
  });
  const flat = [row(eye, 0.13, 0, 0.8), row(mid, 0.09, 0, 1), row(grind, 0.07, bow * 0.8, 1.05)];
  const ground = [row(grind, 0.07, bow * 0.8, 1), row(edge, 0.012, bow, 1.15)];
  const order = <T,>(a: T[]): T[] => (s > 0 ? a : [...a].reverse());
  return [p(face, leaf(order(flat), 'lr', { crease: 0.6 })), p(rim, leaf(order(ground), s > 0 ? 'l' : 'r', { crease: 0.5 }))];
}
/** One of the moon axe's crescents to side `s`: a wide half circle with a hollow inside, two thin horns, its rim a lamp. */
function crescent(s: 1 | -1, y: number, r: number): ToolPart[] {
  const rows = [-1, -0.8, -0.45, 0, 0.45, 0.8, 1].map((k) => {
    const dy = k * r * 0.93;
    const out = Math.sqrt(r * r - dy * dy);
    const inner = r * 0.35 + r * 0.22 * Math.sqrt(Math.max(0, 1 - k * k));
    return [y + dy, inner, out] as const;
  });
  const col4 = (f: number, z: number) => rows.map(([py, i, o]) => [s * (i + (o - i) * f), py, z, 1] as const);
  const band = (a: number, za: number, b: number, zb: number, c: string, glow?: number): ToolPart => {
    const cols = [col4(a, za), col4(b, zb)];
    return p(c, leaf(s > 0 ? cols : cols.reverse(), 'lr', { crease: 0.5 }), undefined, undefined, glow);
  };
  return [band(0, 0.02, 0.34, 0.13, PURPLE), band(0.34, 0.13, 0.64, 0.1, C.sky, 0.3), band(0.64, 0.1, 1, 0.012, MOON, 0.55)];
}
/** A pointed thorn from the middle of a head, turned out of the picture plane by `ry` and leaning by `rz`. */
const thorn = (h: string, y: number, from: number, long: number, thick: number, rz: number, ry: number): ToolPart =>
  p(h, col([[from, thick, thick, 0.85], [from + long, 0.008, 0.008, 1.25]], ngon(4)).rotateZ(rz).rotateY(ry), [0, y, 0]);

const BUILD: Readonly<Record<WeaponId, () => ToolPart[]>> = {
  tavern_sword: () => swordParts('tavern'),
  harbour_cutlass: () => swordParts('cutlass'),
  // A woodman's axe: a square poll, a pinched neck and a flared wedge with a round edge; green grip.
  woodland_axe: () => [
    ...haft(-1.3, 1.16, 0.085, STEEL),
    ...axeHead(1, [0.08, 0.54, 0.92], [0.27, 0.46, 0.83], [0.53, 0.24, 0.88], [0.62, 0.12, 0.93], 0.11, STEEL, C.white),
    p(IRON, block(0.34, 0.36, 0.28, 0.05), [-0.07, 0.72, 0]), binding(GREEN, 0.085, ...LONG),
  ],
  // The Viking bearded axe: a straight top and a long hooked beard running down; blue grip.
  bearded_axe: () => [
    ...haft(-1.3, 1.2, 0.085, STEEL),
    ...axeHead(1, [0.08, 0.66, 1.0], [0.3, 0.36, 0.98], [0.57, -0.2, 0.97], [0.68, -0.4, 0.94], 0.06, STEEL, C.white),
    p(IRON, block(0.3, 0.34, 0.28, 0.05), [-0.06, 0.83, 0]), binding(BLUE, 0.085, ...LONG),
  ],
  // A club that is thickest near its top, three copper bands. The owner kept this one (2 Jan): as it was, with its baked picture.
  oak_cudgel: () => [
    { ...as('#6e4a32', p(C.ink, col([[-1.24, 0.11, 0.11, 0.75], [-0.4, 0.12, 0.12, 0.95], [0.2, 0.22, 0.22, 1], [0.72, 0.36, 0.36, 1.05], [1.06, 0.34, 0.34, 1.1], [1.2, 0.2, 0.2, 1.25]], ngon(8), { sides: [1.04, 0.9, 1, 0.94], crease: 0.5 }))), on: 'shaft' },
    ...[collar(C.clay, 0.34, 0.31, 0.15), collar(C.clay, 0.92, 0.41, 0.17), pommel(C.clay, -1.2, 0.17),
      ...[0, 1, 2, 3, 4, 5].map((i) => p(C.clay, col([[0.33, 0.09, 0.09, 0.9], [0.46, 0.045, 0.045, 1.2]], ngon(4)).rotateZ(-Math.PI / 2).rotateY((i * Math.PI) / 3 + 0.26), [0, 0.64, 0]))].map((q) => as('#c56f45', q)),
    // (the club: 0.11 at the foot, 0.12 at -0.4, 0.22 at 0.2)
    { ...as('#4b3a30', p(C.ink, sleeve(-0.98, -0.1, ngon(8), 4, (y, ridge) => Math.max(ridge ? 0.16 : 0.14, (y < -0.4 ? 0.12 : 0.12 + (y + 0.4) / 6) * (ridge ? 1.22 : 1.1))))), on: 'grip' },
  ],
  // The Ottoman flanged mace: six long pointed ribs round a core, a small finial, a steel shaft and a purple grip.
  flanged_mace: () => [
    ...haft(-1.3, 0.34, 0.075, STEEL, STEEL),
    ...[0, 1, 2, 3, 4, 5].map((i) => p(i % 2 ? STEEL : C.white, leaf([
      [[0.07, 0.34, 0.035, 0.85], [0.07, 0.62, 0.035, 0.95], [0.07, 1.02, 0.035, 1], [0.07, 1.26, 0.03, 1.1]],
      [[0.1, 0.36, 0.04, 0.9], [0.36, 0.64, 0.045, 1.05], [0.38, 0.98, 0.045, 1.15], [0.09, 1.28, 0.035, 1.2]],
    ], 'l').rotateY((i * Math.PI) / 3))),
    p(IRON, col([[0.32, 0.09, 0.09, 0.8], [0.6, 0.14, 0.14, 0.95], [1.0, 0.14, 0.14, 1.05], [1.28, 0.08, 0.08, 1.15]], ngon(8), { crease: 0.6 })),
    pommel(STEEL, 1.36, 0.08), collar(STEEL, 0.28, 0.14), binding(PURPLE, 0.075, -1.08, -0.46),
  ],
  // The morning star: a dark iron ball, long thin bone thorns all round it, a dark staff and a violet crystal in its foot.
  thorn_mace: () => [
    { ...p(EBONY, col([[-1.16, 0.09, 0.09, 0.85], [0.5, 0.086, 0.086, 1.05]], cutSq(0.6), { hollow: true, crease: 1 })), on: 'shaft' },
    gem(C.orchid, [0, -1.24, 0], 0.17, 0.45, [Math.PI, 0, 0]),
    p(C.dusk, col([[0.42, 0.14, 0.14, 0.7], [0.52, 0.27, 0.27, 0.85], [0.74, 0.34, 0.34, 1], [0.96, 0.27, 0.27, 1.15], [1.07, 0.12, 0.12, 1.3]], ngon(6), { crease: 0.5 })),
    thorn(BONE, 0.74, 0.3, 0.5, 0.07, 0, 0),
    // in the plane you see, and across it: sideways, up and down
    ...[0, 1, 2, 3].flatMap((i) => [thorn(BONE, 0.74, 0.3, 0.42, 0.07, -Math.PI / 2, (i * Math.PI) / 2), ...[-1, 1].map((v) => thorn(BONE, 0.74, 0.3, v > 0 ? 0.36 : 0.4, 0.065, -Math.PI / 2 + v * 0.8, (i * Math.PI) / 2 + (v > 0 ? 0 : 0.79)))]),
    collar(IRON, 0.38, 0.14), binding(EBONY, 0.09, -0.8, 0.06),
  ],
  // The boar spear of 1430: a long socket with broad lugs and a triangular blade; green grip.
  boar_spear: () => [
    ...haft(-1.72, 0.26, 0.08, STEEL),
    p(IRON, col([[0.14, 0.108, 0.108, 0.8], [0.26, 0.128, 0.128, 1], [0.76, 0.1, 0.1, 1.15], [0.84, 0.08, 0.08, 1.25]], ngon(8), { crease: 0.6 })),
    ...wings([[0.07, 0.24, 0.56], [0.26, 0.3, 0.55], [0.44, 0.38, 0.6]], STEEL, EDGE, 0.06),
    ...leafBlade([[0.78, 0.07], [1.06, 0.31], [1.5, 0.18], [1.98, 0]], 0.055),
    binding(GREEN, 0.08, -1.42, -0.62),
  ],
  // A long leaf blade over two gilded wings, a red stone at its neck on both faces, a red grip.
  winged_spear: () => [
    ...haft(-1.72, 0.3, 0.08, STEEL),
    p(IRON, col([[0.2, 0.108, 0.108, 0.85], [0.66, 0.1, 0.1, 1.15]], ngon(8), { crease: 0.6 })),
    collar(GOLD, 0.24, 0.135, 0.14),
    ...wings([[0.07, 0.4, 0.7], [0.3, 0.5, 0.7], [0.5, 0.62, 0.8], [0.6, 0.78, 0.86]], GOLD, C.butter, 0.06),
    ...leafBlade([[0.76, 0.08], [0.98, 0.22], [1.42, 0.22], [1.98, 0]], 0.055),
    ...[1, -1].map((s) => gem(C.red, [0, 0.64, s * 0.13], 0.11, 0.45, [(s * Math.PI) / 2, 0, 0])),
    binding(RED, 0.08, -1.42, -0.62),
  ],
  // The processional moon axe: two thin crescents of cold light on a cross bar, a crystal like a third moon between them, a spike on top.
  gravemoon_axe: () => [
    ...haft(-1.34, 0.86, 0.09, STEEL, C.dusk),
    ...([1, -1] as const).flatMap((s) => crescent(s, 0.86, 0.86)),
    p(STEEL, block(0.86, 0.13, 0.13, 0.03), [0, 0.86, 0]),
    ...[1, -1].map((s) => gem(MOON, [0, 0.86, s * 0.11], 0.16, 0.55, [(s * Math.PI) / 2, 0, 0])),
    thorn(EDGE, 0.9, 0.04, 0.6, 0.09, 0, 0),
    binding(PURPLE, 0.09, -0.98, -0.22),
  ],
};

export const weaponParts = (id: WeaponId): ToolPart[] => BUILD[id]();
