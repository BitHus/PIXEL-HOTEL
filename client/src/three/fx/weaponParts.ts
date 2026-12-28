// WEAPONS IN THE HAND (28 Dec): the shapes of shared/data/weapons.json, one set of parts for the bag picture (iconBakeList.ts) AND the thing in the
// doll's fist (people/held3d.ts), in the family of the forged tools (toolTiers3d.ts: chunky heads, thick wrapped hafts, iron collars).
// Old and worn, no emblems: a weapon is told by its OUTLINE first, then by the one colour of its binding (red, blue, green, purple) and its brass.
// THE LADDER (owner 29 Dec, rare must look rare): common = plain iron and wood with ONE colour; rare = gilded, with a crystal in it; ultra rare = a big
// outline of its own, an edge that gives light, and WEAPON_AURA (glow, motes, a ribbon on the blow: people/weaponAura3d.ts).
// Built upright along +y, the working edge at +x; the fist closes at y = WEAPON_FIST.
import type { WeaponId } from '@pixel-hotel/shared';
import { C, type V3 } from './charmGeo.ts';
import { bar, block, col, cutSq, leaf, ngon, wrap } from './toolGeo.ts';
import { blade, put, type ToolPart } from './toolTiers3d.ts';

/** Where the fist closes (tool units): the middle of the binding. */
export const WEAPON_FIST = -0.68;
/** A spear is held low, so its butt clears the coat and the point is well out in front. */
export const SPEAR_FIST = -1.1;

const world = (hex: string, q: ToolPart): ToolPart => ({ ...q, world: hex });
/** [the icon's palette colour, the same thing in the world]. */
type Hue = readonly [string, string];
const GOLD: Hue = [C.amber, '#e0aa35'];
const RED: Hue = [C.wine, '#a12c38'];
const BLUE: Hue = [C.navy, '#2f5f9e'];
const GREEN: Hue = [C.green, '#3d7d48'];
const PURPLE: Hue = [C.plum, '#75427d'];
const BRASS: Hue = [C.amber, '#c79a45'];
const IRON: Hue = [C.slate, '#5d6470'];
const STEEL: Hue = [C.steel, '#98a1af'];
const EDGE: Hue = [C.silver, '#d3dae3'];
const DARK: Hue = [C.night, '#33344a'];
const BONE: Hue = [C.cream, '#e6dcc4'];
/** Moonlight: an edge that is a lamp itself. */
const MOON: Hue = [C.cyan, '#4fc9da'];
const DUSK: Hue = [C.plum, '#54396b'];
const OAK: Hue = [C.oak, '#96633c'];
const COPPER: Hue = [C.clay, '#c56f45'];
const p = (h: Hue, geo: ToolPart['geo'], at?: V3, r?: V3, glow?: number): ToolPart => world(h[1], put(geo, h[0], at, r, glow));

/** The leather or cord binding round the fist. */
const binding = (h: Hue, r = 0.125, y0 = -0.98, y1 = -0.38): ToolPart => p(h, wrap(y0, y1, r, y1 > -0.2 ? 6 : 4));
/** Long enough to show above the fist: on the hafted ones this is where the colour is. */
const LONG = [-0.98, 0.14] as const;
/** Two strips of the same leather hanging from a sword's pommel: the fist covers the rest of its colour. */
const tails = (h: Hue): ToolPart[] => [0.16, -0.12].map((x, i) => p(h, bar([[x * 0.4, -1.2, 0.07, 0.05, 1.1], [x, -1.42, 0.085, 0.04, 1], [x * 1.5, -1.62 - i * 0.12, 0.09, 0.035, 0.9]])));
/** A stout haft with an iron (or brass) butt. */
const haft = (y0: number, y1: number, r: number, butt: Hue, wood: Hue = OAK): ToolPart[] => [
  p(wood, col([[y0 + 0.1, r, r, 0.85], [y1, r * 0.94, r * 0.94, 1.05]], cutSq(0.6), { hollow: true, crease: 1 })),
  p(butt, col([[y0, r * 0.9, r * 0.9, 0.7], [y0 + 0.05, r * 1.35, r * 1.35, 0.95], [y0 + 0.17, r * 1.35, r * 1.35, 1.1], [y0 + 0.22, r, r, 1.25]], cutSq(0.6))),
];
const collar = (h: Hue, y: number, r: number, tall = 0.12): ToolPart =>
  p(h, col([[y - tall / 2, r * 0.86, r * 0.86, 0.75], [y - tall / 4, r, r, 1], [y + tall / 4, r, r, 1.1], [y + tall / 2, r * 0.86, r * 0.86, 1.25]], cutSq(0.62)));
const pommel = (h: Hue, y: number, r: number): ToolPart => p(h, col([[y - r, r * 0.5, r * 0.5, 0.75], [y - r * 0.4, r, r * 0.92, 0.95], [y + r * 0.4, r, r * 0.92, 1.1], [y + r, r * 0.6, r * 0.6, 1.2]], ngon(8), { crease: 0.9 }));
const guardArm = (h: Hue, s: number, reach: number, lift: number): ToolPart =>
  p(h, bar([[s * 0.1, -0.34, 0.085, 0.11, 0.9], [s * reach * 0.8, -0.34 + lift, 0.07, 0.09, 1], [s * reach, -0.34 + lift, 0.12, 0.13, 1.1], [s * (reach + 0.1), -0.34 + lift, 0.07, 0.08, 1.2]]));

/** A cut crystal: six sides, a flat table; it lights up a little by itself. `r` turns it out of the picture plane. */
const gem = (icon: string, hue: string, at: V3, size: number, glow = 0.45, r?: V3): ToolPart =>
  p([icon, hue], col([[-size, 0.012, 0.012, 0.75], [-size * 0.1, size * 0.8, size * 0.8, 1], [size, size * 0.3, size * 0.3, 1.35]], ngon(6), { crease: 0.1 }), at, r, glow);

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
  gravemoon_axe: { inner: [0, 0.35], outer: [0, 1.75], spread: 0.95, glow: 1.75, color: '#5fdcf0', deep: '#7b4fa8' },
};

/** An axe head to side `s`: three upright rows of points [x, foot, top] from the eye out, then the ground edge, bowed out by `bow`. */
function axeHead(s: 1 | -1, eye: readonly [number, number, number], mid: readonly [number, number, number], grind: readonly [number, number, number], edge: readonly [number, number, number], bow: number, face: Hue, rim: Hue, N = 6): ToolPart[] {
  const row = (r: readonly [number, number, number], half: number, curve: number, shade: number) => Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N;
    return [s * (r[0] + curve * (1 - (2 * t - 1) ** 2)), r[1] + (r[2] - r[1]) * t, half, shade * (0.9 + 0.2 * t)] as const;
  });
  const flat = [row(eye, 0.13, 0, 0.8), row(mid, 0.1, 0, 1), row(grind, 0.075, bow * 0.8, 1.05)];
  const ground = [row(grind, 0.075, bow * 0.8, 1), row(edge, 0.012, bow, 1.15)];
  const order = <T,>(a: T[]): T[] => (s > 0 ? a : [...a].reverse());
  return [p(face, leaf(order(flat), 'lr', { crease: 0.6 }), undefined, undefined, rim === MOON ? 0.3 : undefined), p(rim, leaf(order(ground), s > 0 ? 'l' : 'r', { crease: 0.5 }), undefined, undefined, rim === MOON ? 0.55 : undefined)];
}
/** A pointed thorn from the middle of a head, turned out of the picture plane by `ry` and leaning by `rz`. */
const thorn = (h: Hue, y: number, from: number, long: number, thick: number, rz: number, ry: number): ToolPart =>
  p(h, col([[from, thick, thick, 0.85], [from + long, 0.008, 0.008, 1.25]], ngon(5)).rotateZ(rz).rotateY(ry), [0, y, 0]);

/** A curved cutlass blade: the edge at +x sweeps back to the point. */
function cutlass(): ToolPart[] {
  const N = 7;
  const at = (k: number, half: number, shade: number) => Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N;
    const back = -0.15 - 0.3 * t * t; // the back bows away
    const wide = i === N ? 0 : (0.3 + 0.12 * Math.sin(Math.PI * Math.min(1, t * 1.15))) * (t > 0.7 ? 1 - ((t - 0.7) / 0.3) ** 2 * 0.85 : 1);
    return [back + wide * k, -0.24 + 1.62 * t, i === N ? 0.012 : half, shade] as const;
  });
  return [
    p(STEEL, leaf([at(0, 0.055, 0.85), at(0.35, 0.07, 1), at(0.68, 0.055, 1.05)], 'r', { crease: 0.5 }), undefined, undefined, 0.3),
    p(EDGE, leaf([at(0.68, 0.055, 1), at(1, 0.01, 1.12)], 'l', { crease: 0.5 }), undefined, undefined, 0.3),
    p(GOLD, leaf([at(-0.12, 0.085, 0.95), at(0.16, 0.085, 1.15)], 'r', { crease: 0.5 }), undefined, undefined, 0.3),
  ];
}

const BUILD: Readonly<Record<WeaponId, () => ToolPart[]>> = {
  // Broad and plain, a straight iron cross, deep red leather.
  tavern_sword: () => [
    ...blade([[-0.26, 0.22], [0.98, 0.2], [1.36, 0]], { inset: 0.08, t: 0.075, drop: 0.18, face: C.steel, edge: C.silver }).map((q, i) => world(i === 2 ? STEEL[1] : EDGE[1], q)),
    p(IRON, block(0.3, 0.24, 0.28, 0.06), [0, -0.34, 0]), guardArm(IRON, -1, 0.44, 0), guardArm(IRON, 1, 0.44, 0),
    binding(RED, 0.12), pommel(IRON, -1.1, 0.19), ...tails(RED),
  ],
  // Curved, a gilded back to the blade, a golden bow over the knuckles, a blue crystal in the guard and one for a pommel.
  harbour_cutlass: () => [
    ...cutlass(),
    p(GOLD, col([[-0.42, 0.24, 0.2, 0.8], [-0.24, 0.36, 0.27, 1.15]], ngon(8), { crease: 0.9 })),
    ...[0, Math.PI].map((ry) => gem(C.cyan, '#3aa0e8', [0, -0.33, ry ? -0.25 : 0.25], 0.13, 0.45, [ry ? -Math.PI / 2 : Math.PI / 2, 0, 0])),
    p(GOLD, bar([[0.24, -0.34, 0.07, 0.1, 1.1], [0.4, -0.52, 0.06, 0.1, 1.05], [0.41, -0.78, 0.06, 0.1, 1], [0.28, -1.0, 0.06, 0.09, 0.9], [0.06, -1.08, 0.06, 0.08, 0.85]], ngon(6), undefined, false, { crease: 1 })),
    binding(BLUE, 0.12), gem(C.cyan, '#3aa0e8', [0, -1.14, 0], 0.19, 0.45, [Math.PI, 0, 0]),
  ],
  // One broad crescent and a green grip.
  woodland_axe: () => [
    ...haft(-1.3, 1.02, 0.11, IRON),
    ...axeHead(1, [0.1, 0.42, 0.86], [0.32, 0.4, 0.9], [0.52, 0.22, 1.06], [0.68, 0.12, 1.16], 0.1, IRON, EDGE),
    p(IRON, block(0.36, 0.5, 0.32, 0.07), [-0.04, 0.64, 0]), collar(IRON, 0.32, 0.16), binding(GREEN, 0.145, ...LONG),
  ],
  // The edge runs down into a long hooked beard.
  bearded_axe: () => [
    ...haft(-1.3, 1.14, 0.11, IRON, [C.walnut, '#6b4a35']),
    ...axeHead(1, [0.1, 0.6, 1.0], [0.36, 0.52, 1.04], [0.62, -0.1, 1.12], [0.8, -0.2, 1.2], 0.05, STEEL, EDGE),
    p(IRON, block(0.36, 0.46, 0.32, 0.07), [-0.04, 0.8, 0]),
    p(IRON, bar([[-0.18, 0.8, 0.13, 0.12, 0.9], [-0.38, 0.8, 0.13, 0.12, 1], [-0.44, 0.8, 0.09, 0.08, 1.15]])),
    collar(IRON, 0.42, 0.16), binding(BLUE, 0.145, ...LONG),
  ],
  // A club that is thickest near its top, three copper bands.
  oak_cudgel: () => [
    p([C.ink, '#6e4a32'], col([[-1.24, 0.11, 0.11, 0.75], [-0.4, 0.12, 0.12, 0.95], [0.2, 0.22, 0.22, 1], [0.72, 0.36, 0.36, 1.05], [1.06, 0.34, 0.34, 1.1], [1.2, 0.2, 0.2, 1.25]], ngon(8), { sides: [1.04, 0.9, 1, 0.94], crease: 0.5 })),
    collar(COPPER, 0.34, 0.31, 0.15), collar(COPPER, 0.92, 0.41, 0.17), pommel(COPPER, -1.2, 0.17),
    ...[0, 1, 2, 3, 4, 5].map((i) => p(COPPER, col([[0.33, 0.09, 0.09, 0.9], [0.46, 0.045, 0.045, 1.2]], ngon(4)).rotateZ(-Math.PI / 2).rotateY((i * Math.PI) / 3 + 0.26), [0, 0.64, 0])),
    binding([C.ink, '#4b3a30'], 0.16, -0.98, -0.1),
  ],
  // Six ribs round an iron heart.
  flanged_mace: () => [
    ...haft(-1.3, 0.6, 0.105, IRON, [C.steel, '#7f8896']),
    ...[0, 1, 2, 3, 4, 5].map((i) => p(i % 2 ? STEEL : EDGE, leaf([
      [[0.1, 0.5, 0.05, 0.8], [0.1, 0.8, 0.05, 0.95], [0.1, 1.16, 0.05, 1]],
      [[0.3, 0.52, 0.055, 0.9], [0.44, 0.84, 0.055, 1.05], [0.26, 1.18, 0.05, 1.15]],
    ]).rotateY((i * Math.PI) / 3))),
    p(IRON, col([[0.46, 0.13, 0.13, 0.8], [0.6, 0.18, 0.18, 0.95], [1.1, 0.18, 0.18, 1.05], [1.24, 0.13, 0.13, 1.1], [1.4, 0.03, 0.03, 1.25]], ngon(8), { crease: 0.6 })),
    collar(IRON, 0.4, 0.17), binding(PURPLE, 0.145, ...LONG),
  ],
  // A black iron head grown full of bone, dull gold round its neck and a violet crystal in a claw at the foot.
  thorn_mace: () => [
    p([C.dusk, '#4a4152'], col([[-1.2, 0.11, 0.11, 0.85], [0.56, 0.104, 0.104, 1.05]], cutSq(0.6), { hollow: true, crease: 1 })),
    gem(C.orchid, '#a548d8', [0, -1.26, 0], 0.2, 0.45, [Math.PI, 0, 0]),
    p(DARK, col([[0.4, 0.16, 0.16, 0.7], [0.52, 0.3, 0.3, 0.85], [0.72, 0.38, 0.38, 1], [0.92, 0.36, 0.36, 1.1], [1.1, 0.2, 0.2, 1.25]], ngon(8), { crease: 0.5 })),
    ...[0, 1, 2, 3, 4, 5].map((i) => thorn(BONE, 0.74, 0.3, 0.4, 0.105, -Math.PI / 2 - (i % 2 ? 0.35 : -0.12), (i * Math.PI) / 3)),
    ...[0, 1, 2].map((i) => thorn(BONE, 0.82, 0.28, 0.36, 0.09, -0.72, (i * Math.PI * 2) / 3 + 0.5)),
    thorn(BONE, 0.8, 0.28, 0.42, 0.1, 0, 0),
    collar(GOLD, 0.32, 0.22, 0.14),
    binding(PURPLE, 0.15, ...LONG),
  ],
  // A broad leaf, two lugs that hold it off, a green binding.
  boar_spear: () => [
    ...haft(-1.72, 0.8, 0.09, IRON),
    ...blade([[0.8, 0.1], [1.0, 0.27], [1.3, 0.23], [1.78, 0]], { inset: 0.09, t: 0.075, drop: 0.2, face: C.steel, edge: C.silver }).map((q, i) => world(i === 2 ? STEEL[1] : EDGE[1], q)),
    p(IRON, col([[0.42, 0.11, 0.11, 0.8], [0.48, 0.15, 0.15, 1], [0.76, 0.12, 0.12, 1.1], [0.9, 0.09, 0.09, 1.2]], ngon(8), { crease: 0.6 })),
    ...[-1, 1].map((s) => p(IRON, bar([[s * 0.08, 0.64, 0.07, 0.08, 0.9], [s * 0.3, 0.64, 0.06, 0.07, 1.05], [s * 0.38, 0.68, 0.05, 0.06, 1.2]]))),
    p(GREEN, wrap(0.06, 0.4, 0.135, 2)), binding(GREEN, 0.125, -1.42, -0.62),
  ],
  // A long blade over two wide golden wings, a red crystal on both sides of the socket, gold on the shaft.
  winged_spear: () => [
    ...haft(-1.72, 0.7, 0.09, GOLD, [C.walnut, '#5d3d30']),
    ...blade([[0.74, 0.12], [0.9, 0.2], [1.42, 0.15], [1.85, 0]], { inset: 0.07, t: 0.08, drop: 0.18, face: C.steel, edge: C.white, ridge: 1.3 }).map((q, i) => world(i === 2 ? STEEL[1] : EDGE[1], q)),
    p(GOLD, col([[0.42, 0.1, 0.1, 0.8], [0.48, 0.16, 0.16, 1], [0.7, 0.13, 0.13, 1.1], [0.84, 0.09, 0.09, 1.2]], ngon(8), { crease: 0.6 })),
    ...[-1, 1].map((s) => p(GOLD, bar([[s * 0.08, 0.54, 0.1, 0.09, 0.85], [s * 0.36, 0.56, 0.11, 0.08, 1], [s * 0.58, 0.8, 0.08, 0.06, 1.1], [s * 0.6, 1.16, 0.012, 0.02, 1.25]], ngon(6), undefined, false, { crease: 1 }))),
    ...[1, -1].map((s) => gem(C.red, '#d8303c', [0, 0.6, s * 0.14], 0.13, 0.45, [(s * Math.PI) / 2, 0, 0])),
    collar(GOLD, -0.52, 0.15, 0.1), binding(RED, 0.125, -1.42, -0.62),
  ],
  // Two dark moons far wider than any other head, an edge that gives cold light, a crystal like a third moon between them, a long thorn on top.
  gravemoon_axe: () => [
    ...haft(-1.34, 1.0, 0.115, EDGE, [C.dusk, '#2f2b42']),
    ...([1, -1] as const).flatMap((s) => axeHead(s, [0.1, 0.52, 1.02], [0.34, 0.5, 1.04], [0.6, -0.2, 1.74], [0.72, -0.34, 1.88], 0.34, DUSK, MOON, 5)),
    p(DARK, block(0.34, 0.6, 0.34, 0.08), [0, 0.77, 0]),
    ...[1, -1].map((s) => gem(C.cyan, MOON[1], [0, 0.77, s * 0.2], 0.17, 0.55, [(s * Math.PI) / 2, 0, 0])),
    thorn(EDGE, 1.0, 0.04, 0.8, 0.1, 0, 0),
    binding(PURPLE, 0.15, ...LONG),
  ],
};

export const weaponParts = (id: WeaponId): ToolPart[] => BUILD[id]();
/** The bag picture: the same thing, with a few still motes round it where the hand has moving ones. */
export const weaponIconParts = (id: WeaponId): ToolPart[] => [
  ...weaponParts(id),
  ...(WEAPON_AURA[id] ? ([[-0.85, -0.35, 0.1], [0.62, -0.62, 0.12], [-0.42, 2.02, 0.08]] as const).map(([x, y, s]) =>
    p([C.white, '#ffffff'], col([[-s, 0.01, 0.01, 1], [0, s * 0.7, s * 0.7, 1.1], [s, 0.01, 0.01, 1.2]], ngon(4)), [x, y, 0])) : []),
];
