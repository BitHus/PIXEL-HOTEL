// ICON AUDIT 4 DEC, DISH CHARMS R1: the 18 fixed dishes (pixel) and the 27 free-slot dishes (CODE placeholders) are baked charms.
// A dish = ONE vessel (wooden bowl, iron pot, cream plate, clay pie dish, tart ring, jar) + its filling in the dish's own colours + the
// REAL ingredient where it reads (same-model rule: the farm's harvested crop, blocks/cropModels3d.ts cropProduce; the bag fish,
// fx/fishCharms3d.ts). Slot dishes take their member: pot of carrot = a pot with a carrot in it, carp pie = a carp baked into the crust.
// Dev bake only (fx/iconBake.ts, `node e2e/tools/icon-bake.mjs --set=dish --live <port>`).
import * as THREE from 'three';
import { CROP_TYPES, paletteColor, type PaletteName } from '@pixel-hotel/shared';
import { ISO_YAW0 } from '../core/isoCamera.ts';
import { cropProduce } from '../blocks/cropModels3d.ts';
import { C, ca, co, cy, ext, ic, rb, sp, taper, to, type Part, type V3 } from './charmGeo.ts';
import { fishCharmParts } from './fishCharms3d.ts';

const PI = Math.PI;
const mats = new Map<string, THREE.Material>();
const matOf = (c: string, flat = false, vertexColors = false): THREE.Material => {
  const k = `${c}|${flat}|${vertexColors}`;
  let m = mats.get(k);
  if (!m) mats.set(k, (m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, metalness: 0, flatShading: flat, vertexColors })));
  return m;
};
export function meshes(parts: readonly Part[]): THREE.Group {
  const g = new THREE.Group();
  for (const p of parts) {
    const m = new THREE.Mesh(p.geo, matOf(p.c, p.flat ?? false, p.geo.hasAttribute('color')));
    if (p.p) m.position.set(...p.p);
    if (p.r) m.rotation.set(...p.r);
    if (p.s) m.scale.set(...p.s);
    g.add(m);
  }
  return g;
}
const cap = (r: number, frac: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 24, 12, 0, PI * 2, 0, (PI / 2) * frac);
/** Toward the camera in model space (the bake turns the model -0.12 about y). */
const FRONT = new THREE.Vector3(Math.sin(ISO_YAW0 + 0.12), 0, Math.cos(ISO_YAW0 + 0.12));
const at = (f: number, r: number, y: number): V3 => {
  // f along the front direction, r to the right of it
  const right = new THREE.Vector3(FRONT.z, 0, -FRONT.x);
  return [FRONT.x * f + right.x * r, y, FRONT.z * f + right.z * r];
};

/** A palette name or a hex. */
const hex = (c: string): string => (c.startsWith('#') ? c : paletteColor(c as PaletteName));

// ---- vessels: each returns its parts and the height of the food surface ----
interface Vessel { parts: Part[]; top: number; rim: number; hot?: boolean }
function bowl(): Vessel {
  // critic R1: a shallow brown wooden bowl hid brown stews and read as a flat disc; now a deep cream pottery bowl with a sky glaze band
  // 24 Dec: `top` lies over the body's own lid (0.60) and under the lip: at 0.58 the cream lid hid the soup's colour. The same in pot().
  return { top: 0.615, rim: 0.73, hot: true, parts: [
    { geo: cy(0.8, 0.46, 0.72, 32), c: C.cream, p: [0, 0.24, 0] },
    { geo: cy(0.4, 0.44, 0.12, 24), c: C.tan, p: [0, -0.16, 0] },
    { geo: cy(0.75, 0.7, 0.1, 32), c: C.sky, p: [0, 0.34, 0] },
    { geo: to(0.78, 0.06), c: C.white, p: [0, 0.6, 0], r: [PI / 2, 0, 0] },
  ] };
}
function pot(): Vessel {
  return { top: 0.58, rim: 0.73, hot: true, parts: [
    // the belly is a HALF ball: a whole one came up through the middle of the soup
    { geo: new THREE.SphereGeometry(0.82, 24, 8, 0, PI * 2, PI / 2, PI / 2), c: C.slate, p: [0, 0.18, 0], s: [1, 0.62, 1] },
    { geo: cy(0.78, 0.82, 0.37, 32), c: C.slate, p: [0, 0.365, 0] },
    { geo: to(0.78, 0.07), c: C.steel, p: [0, 0.56, 0], r: [PI / 2, 0, 0] },
    { geo: to(0.18, 0.06), c: C.dusk, ...{ p: at(0, -0.92, 0.42) }, r: [0, ISO_YAW0 + 0.12 + PI / 2, 0] },
    { geo: to(0.18, 0.06), c: C.dusk, ...{ p: at(0, 0.92, 0.42) }, r: [0, ISO_YAW0 + 0.12 + PI / 2, 0] },
    { geo: cy(0.12, 0.12, 0.2, 10), c: C.dusk, p: at(0.3, -0.35, -0.3) },
    { geo: cy(0.12, 0.12, 0.2, 10), c: C.dusk, p: at(0.3, 0.35, -0.3) },
    { geo: cy(0.12, 0.12, 0.2, 10), c: C.dusk, p: at(-0.45, 0, -0.3) },
  ] };
}
function plate(rim: string = C.tan, body: string = C.cream): Vessel {
  return { top: 0.1, rim: 0.82, parts: [
    { geo: cy(1.0, 0.72, 0.14, 40), c: body, p: [0, 0.03, 0] },
    { geo: to(0.92, 0.06), c: rim, p: [0, 0.1, 0], r: [PI / 2, 0, 0] },
  ] };
}
function pieDish(): Vessel {
  return { top: 0.5, rim: 0.84, parts: [
    { geo: cy(0.92, 0.7, 0.52, 36), c: C.clay, p: [0, 0.18, 0] },
    { geo: to(0.9, 0.07), c: C.rust, p: [0, 0.44, 0], r: [PI / 2, 0, 0] },
  ] };
}
/** A closed crust on a pie dish (fluted edge of lumps). */
function crust(top: number, lit: string = C.sand, dark: string = C.oak, cuts = true): Part[] {
  const out: Part[] = [{ geo: cap(0.86, 1), c: lit, p: [0, top - 0.04, 0], s: [1, 0.34, 1] }];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * PI * 2;
    out.push({ geo: sp(0.12), c: i % 2 ? lit : dark, p: [0.84 * Math.cos(a), top, -0.84 * Math.sin(a)], s: [1, 0.8, 1] });
  }
  if (!cuts) return out;
  // two steam slits
  out.push({ geo: ca(0.03, 0.2), c: dark, p: at(0.1, -0.15, top + 0.26), r: [PI / 2, 0, 0.3] });
  out.push({ geo: ca(0.03, 0.2), c: dark, p: at(0.15, 0.2, top + 0.25), r: [PI / 2, 0, -0.3] });
  return out;
}
/** An open tart: a fluted crust ring and a flat filling. */
function tart(fill: string, fillLit: string): Part[] {
  const out: Part[] = [{ geo: cy(0.92, 0.8, 0.3, 36), c: C.oak, p: [0, 0.1, 0] }, { geo: cy(0.8, 0.8, 0.04, 36), c: fill, p: [0, 0.24, 0] }];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * PI * 2;
    out.push({ geo: sp(0.12), c: i % 2 ? C.sand : C.tan, p: [0.86 * Math.cos(a), 0.24, -0.86 * Math.sin(a)], s: [1, 1.1, 1] });
  }
  out.push({ geo: sp(0.22), c: fillLit, p: at(0.05, -0.3, 0.24), s: [1.3, 0.15, 1] });
  return out;
}
/** Two soft S-curl steam wisps over a hot dish (white, 3 short capsules each), so a bowl also reads as warm food and gains height. */
function steam(top: number): Part[] {
  const out: Part[] = [];
  for (const [r, h] of [[-0.2, 0], [0.22, 0.12]] as const) {
    [0, 1, 2].forEach((i) => out.push({ geo: ca(0.05, 0.18), c: i === 2 ? C.cream : C.white, p: at(-0.1, r + (i % 2 ? 0.08 : -0.02), top + 0.35 + h + i * 0.22), r: [0, 0, i % 2 ? -0.5 : 0.5] }));
  }
  return out;
}
/** A flat liquid / stew surface with lumps. */
function surface(v: Vessel, m: string, l: string, lumps: readonly string[] = []): Part[] {
  const out: Part[] = [{ geo: cy(v.rim, v.rim, 0.04, 32), c: m, p: [0, v.top, 0] }, { geo: sp(0.24), c: l, p: at(0.05, -0.32, v.top + 0.02), s: [1.6, 0.12, 1] }];
  if (v.hot) out.push(...steam(v.top));
  const spots: readonly [number, number][] = [[0.3, 0.25], [-0.25, 0.35], [0.1, -0.35], [-0.35, -0.1], [0.45, -0.15]];
  lumps.forEach((c, i) => {
    const [f, r] = spots[i % spots.length]!;
    out.push({ geo: i % 2 ? sp(0.13) : new THREE.BoxGeometry(0.2, 0.16, 0.2), c, p: at(f, r, v.top + 0.05), r: [0, i, 0.2] });
  });
  return out;
}

/** The harvested crop model, scaled to `size` (its biggest side), placed and leaned. */
function crop(id: string, size: number, p: V3, lean = 0, turn = 0): THREE.Object3D | null {
  const m = cropProduce(id as Parameters<typeof cropProduce>[0], true);
  if (!m) return null;
  const b = m.geometry.boundingBox!;
  m.scale.setScalar(size / Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z));
  const g = new THREE.Group();
  g.add(m);
  g.position.set(...p);
  g.rotation.set(0, turn, lean);
  return g;
}
/** The bag fish (charm parts), in the camera plane, across a plate. */
function fish(id: string, size: number, p: V3, roll: number): THREE.Object3D {
  const { parts } = fishCharmParts(id, undefined, true);
  const inner = meshes(parts);
  const box = new THREE.Box3().setFromObject(inner);
  const s = size / Math.max(box.max.x - box.min.x, box.max.y - box.min.y);
  inner.scale.setScalar(s);
  const c = box.getCenter(new THREE.Vector3()).multiplyScalar(s);
  inner.position.set(-c.x, -c.y, -c.z);
  const spin = new THREE.Group();
  spin.add(inner);
  spin.rotation.z = roll;
  const face = new THREE.Group();
  face.add(spin);
  face.rotation.y = ISO_YAW0 + 0.12;
  face.position.set(...p);
  return face;
}
/** A whole fish on its SIDE, half sunk in a soup or baked into a crust (24 Dec: nothing stands upright in food; the same as the table dish).
 *  Its back is tipped up a little toward the camera, so the whole side reads at 32 px. */
function flatFish(id: string, size: number, p: V3): THREE.Object3D {
  const lean = fish(id, size, [0, 0, 0], 0);
  lean.rotation.set(-PI / 2 + 0.5, ISO_YAW0 + 0.12, 0, 'YXZ');
  lean.position.set(...p);
  return lean;
}
/** Brown on a brown crust does not read: these lie on a bed of pale pastry (the table dish too). */
const BROWN_FISH: ReadonlySet<string> = new Set(['mudfin', 'pond_loach', 'copper_trout']);
/** The eel of the eel pie: a flat coil lying on the crust's dome, its head at the outside front. */
function eelCoil(top: number): Part[] {
  const y = (r: number): number => top - 0.04 + 0.292 * Math.sqrt(1 - (r / 0.86) ** 2) + 0.04;
  const pts = Array.from({ length: 13 }, (_, i): [number, number, number, number] => {
    const a = -ISO_YAW0 - 0.5 + (i / 12) * 10.4;
    const r = 0.6 - i * 0.042;
    return [r * Math.cos(a), y(r), -r * Math.sin(a), 0.125 - i * 0.006];
  });
  const [hx, hy, hz] = pts[0]!;
  return [
    { geo: taper(pts, 90, 14), c: C.sky },
    { geo: sp(0.17), c: C.sky, p: [hx, hy + 0.01, hz], s: [1.1, 0.8, 1.1] },
    ...[-0.09, 0.09].map((d): Part => ({ geo: sp(0.045), c: C.black, p: [hx + FRONT.z * d, hy + 0.13, hz - FRONT.x * d] })),
  ];
}
function garnish(v: Vessel, y = v.top + 0.08): Part[] {
  return [
    { geo: sp(0.1), c: C.green, p: at(-0.25, 0.4, y), s: [1.4, 0.4, 0.8], r: [0, 0.5, 0] },
    { geo: sp(0.09), c: C.lime, p: at(-0.2, 0.52, y + 0.02), s: [1.4, 0.4, 0.8], r: [0, -0.4, 0] },
  ];
}
const CROP_COL = new Map<string, readonly string[]>(CROP_TYPES.map((c) => [c.id as string, (c.icon as { colors: string[] }).colors]));
const cropCols = (id: string): [string, string] => {
  const cs = CROP_COL.get(id) ?? ['sand', 'oak'];
  return [hex(cs[0]!), hex(cs[1] ?? cs[0]!)];
};

// ---- the dishes ----
type Build = (g: THREE.Group) => void;
const add = (g: THREE.Group, parts: Part[], ...objs: (THREE.Object3D | null)[]): void => {
  g.add(meshes(parts));
  for (const o of objs) if (o) g.add(o);
};
const glazeDrips = (y: number): Part[] =>
  [[0.2, -0.25], [-0.15, 0.3], [0.3, 0.2]].map(([f, r]): Part => ({ geo: ca(0.05, 0.12), c: C.butter, p: at(f!, r!, y) }));

const FIXED: Readonly<Record<string, Build>> = {
  roasted_turnip: (g) => { const v = plate(); add(g, [...v.parts, ...garnish(v)], crop('turnip', 1.15, at(0, 0, v.top), 0.25)); },
  potato_stew: (g) => { const v = bowl(); add(g, [...v.parts, ...surface(v, C.oak, C.sand, [C.sand, C.cream, C.orchid, C.sand]), ...garnish(v)]); },
  carrot_soup: (g) => { const v = bowl(); add(g, [...v.parts, ...surface(v, C.orange, C.amber), { geo: to(0.25, 0.05), c: C.cream, p: [0, v.top + 0.03, 0], r: [PI / 2, 0, 0] }, ...garnish(v)], crop('carrot', 0.7, at(-0.2, 0.15, v.top - 0.05), -0.9)); },
  pumpkin_pie: (g) => {
    const v = pieDish();
    add(g, [...v.parts, { geo: cy(0.82, 0.82, 0.06, 36), c: C.orange, p: [0, v.top, 0] }, { geo: sp(0.2), c: C.amber, p: at(0.05, -0.3, v.top + 0.03), s: [1.5, 0.2, 1] },
      ...Array.from({ length: 16 }, (_, i): Part => ({ geo: sp(0.12), c: i % 2 ? C.sand : C.tan, p: [0.86 * Math.cos((i / 16) * PI * 2), v.top + 0.02, -0.86 * Math.sin((i / 16) * PI * 2)] })),
      { geo: sp(0.2), c: C.cream, p: [0, v.top + 0.12, 0], s: [1, 0.7, 1] }, { geo: co(0.12, 0.2, 12), c: C.cream, p: [0, v.top + 0.3, 0] }]);
  },
  glowcap_broth: (g) => { const v = bowl(); add(g, [...v.parts, ...surface(v, C.sky, C.cyan, [C.cream])], crop('glowcap', 0.6, at(0.1, -0.2, v.top - 0.04), 0.3), crop('glowcap', 0.45, at(-0.2, 0.35, v.top - 0.03), -0.3)); },
  grilled_perch: (g) => { const v = plate(); add(g, [...v.parts, ...[-0.3, 0, 0.3].map((r): Part => ({ geo: ca(0.03, 0.9), c: C.walnut, p: at(0, r, v.top + 0.03), r: [PI / 2, ISO_YAW0, 0] })), ...garnish(v)], fish('pebble_perch', 1.5, at(0.05, 0, v.top + 0.35), 0.15)); },
  carp_stew: (g) => { const v = bowl(); add(g, [...v.parts, ...surface(v, C.butter, C.cream, [C.sand, C.cream])], flatFish('lantern_carp', 1.25, at(0.02, 0, v.top + 0.08))); },
  eel_pie: (g) => { const v = pieDish(); add(g, [...v.parts, ...crust(v.top, C.sand, C.oak, false), ...eelCoil(v.top)]); },
  pickled_beets: (g) => {
    add(g, [
      { geo: cy(0.6, 0.6, 1.1, 28), c: C.plum, p: [0, 0.2, 0] }, { geo: cy(0.62, 0.62, 0.08, 28), c: C.ink, p: [0, -0.32, 0] },
      { geo: to(0.5, 0.07), c: C.silver, p: [0, 0.8, 0], r: [PI / 2, 0, 0] }, { geo: cy(0.56, 0.56, 0.22, 28), c: C.red, p: [0, 0.92, 0] },
      { geo: cap(0.56, 1), c: C.white, p: [0, 1.0, 0], s: [1, 0.22, 1] },
      ...[[0.3, -0.2, 0.0], [0.38, 0.15, 0.3], [0.33, -0.05, 0.55]].map(([f, r, y]): Part => ({ geo: cy(0.2, 0.2, 0.08, 18), c: C.orchid, p: at(f!, r!, y!), r: [PI / 2, 0, ISO_YAW0] })),
      { geo: ca(0.05, 0.6), c: C.rose, p: at(0.5, -0.4, 0.25) },
    ]);
  },
  beet_stew: (g) => { const v = bowl(); add(g, [...v.parts, ...surface(v, C.wine, C.red, [C.orchid, C.lime, C.orchid, C.lime]), ...garnish(v)]); },
  leek_broth: (g) => { const v = bowl(); add(g, [...v.parts, ...surface(v, C.lime, C.butter), ...[[0.3, 0.2], [-0.2, 0.3], [0.05, -0.35]].map(([f, r]): Part => ({ geo: to(0.12, 0.05), c: C.green, p: at(f!, r!, v.top + 0.04), r: [PI / 2, 0, 0] }))], crop('leek', 0.8, at(-0.25, -0.2, v.top - 0.05), 0.6)); },
  onion_tart: (g) => { add(g, [...tart(C.sand, C.cream), ...[[0.3, 0.2], [-0.2, 0.3], [0.05, -0.35], [-0.35, -0.2], [0.35, -0.2]].map(([f, r]): Part => ({ geo: to(0.15, 0.05), c: C.orchid, p: at(f!, r!, 0.28), r: [PI / 2, 0, 0] }))]); },
  pepper_roast: (g) => { const v = plate(); add(g, [...v.parts, ...garnish(v)], crop('pepper', 1.0, at(0.05, -0.15, v.top), 0.2), crop('turnip', 0.6, at(-0.2, 0.4, v.top), -0.2)); },
  berry_pudding: (g) => {
    const v = plate();
    add(g, [...v.parts, { geo: cy(0.62, 0.72, 0.6, 28), c: C.orchid, p: [0, v.top + 0.3, 0] }, { geo: cap(0.62, 1), c: C.orchid, p: [0, v.top + 0.6, 0], s: [1, 0.45, 1] },
      { geo: cap(0.6, 0.5), c: C.cream, p: [0, v.top + 0.62, 0], s: [1.04, 0.6, 1.04] },
      ...[[0.55, 0], [0.4, 0.4], [0.45, -0.35]].map(([f, r]): Part => ({ geo: ca(0.07, 0.2), c: C.cream, p: at(f!, r!, v.top + 0.5) })),
      { geo: sp(0.14), c: C.wine, p: [0, v.top + 0.98, 0] }, { geo: sp(0.12), c: C.green, p: [0.12, v.top + 1.06, 0], s: [1.5, 0.4, 0.8] }]);
  },
  cap_skewers: (g) => {
    const v = plate();
    add(g, [...v.parts, ...[-0.3, 0.3].flatMap((r, i): Part[] => [
      { geo: cy(0.03, 0.03, 1.9, 8), c: C.sand, p: at(0, r, v.top + 0.22), r: [0, ISO_YAW0 + 0.12 + PI / 2, PI / 2 - 0.25] },
      ...[-0.55, 0, 0.55].map((d, j): Part => ({ geo: cap(0.24, 1), c: j === 1 ? C.orchid : C.walnut, p: at(d, r, v.top + 0.28 + i * 0.02), s: [1, 0.8, 1] })),
    ])]);
  },
  hearty_hotpot: (g) => { const v = pot(); add(g, [...v.parts, ...surface(v, C.oak, C.sand, [C.orange, C.sand, C.green])], crop('brown_cap', 0.55, at(0.1, -0.25, v.top - 0.05)), crop('leek', 0.75, at(-0.2, 0.3, v.top - 0.05), -0.5)); },
  sunmelon_tart: (g) => { add(g, [...tart(C.butter, C.white), ...[[0.3, 0.2], [-0.2, 0.3], [0.05, -0.35]].map(([f, r], i): Part => ({ geo: cy(0.22, 0.22, 0.06, 3), c: i % 2 ? C.lime : C.amber, p: at(f!, r!, 0.3), r: [0, i, 0] })), { geo: sp(0.1), c: C.wine, p: at(0, 0, 0.34) }]); },
  honeyed_roots: (g) => { const v = plate(); add(g, [...v.parts, ...glazeDrips(v.top + 0.25)], crop('honey_root', 1.0, at(0, -0.2, v.top), 0.3), crop('carrot', 0.8, at(-0.15, 0.3, v.top + 0.05), -1.0)); },
  // MI-2 FISH KITCHEN: each dish shows its own fish (the bag fish, same-model rule) on its own vessel.
  mudfin_fritters: (g) => {
    const v = plate();
    add(g, [...v.parts, ...[[0.3, -0.35], [-0.3, -0.3], [0.05, 0.4], [-0.35, 0.3]].map(([f, r]): Part => ({ geo: sp(0.24), c: C.amber, p: at(f!, r!, v.top + 0.14), s: [1.2, 0.7, 1] })), ...garnish(v)],
      fish('mudfin', 0.95, at(0.1, 0, v.top + 0.3), 0.2));
  },
  minnow_skewers: (g) => {
    const v = plate(C.green);
    add(g, [...v.parts, ...[-0.28, 0.28].map((r): Part => ({ geo: cy(0.03, 0.03, 1.9, 8), c: C.sand, p: at(0, r, v.top + 0.22), r: [0, ISO_YAW0 + 0.12 + PI / 2, PI / 2 - 0.25] }))],
      fish('reed_minnow', 0.75, at(-0.35, -0.28, v.top + 0.32), 0.1), fish('reed_minnow', 0.75, at(0.35, -0.28, v.top + 0.32), 0.1), fish('reed_minnow', 0.75, at(0, 0.28, v.top + 0.32), -0.1));
  },
  goby_crisps: (g) => {
    const v = bowl();
    add(g, [...v.parts, { geo: cap(0.7, 1), c: C.butter, p: [0, v.top - 0.04, 0], s: [1, 0.35, 1] }, ...[[0.25, 0.3], [-0.3, 0.2], [0.05, -0.35]].map(([f, r]): Part => ({ geo: new THREE.BoxGeometry(0.22, 0.05, 0.16), c: C.amber, p: at(f!, r!, v.top + 0.18), r: [0.4, f!, 0.3] }))],
      flatFish('dune_goby', 1.15, at(0.05, 0, v.top + 0.27)));
  },
  smoked_dace: (g) => {
    const v = plate(C.rust);
    add(g, [...v.parts, ...[[0.35, 0.35], [0.4, -0.3]].map(([f, r]): Part => ({ geo: to(0.14, 0.05), c: C.orchid, p: at(f!, r!, v.top + 0.04), r: [PI / 2, 0, 0] })), { geo: sp(0.1), c: C.silver, p: at(-0.3, 0.45, v.top + 0.5), s: [1.6, 1, 1] }],
      fish('silver_dace', 1.35, at(-0.05, -0.05, v.top + 0.34), 0.1));
  },
  loach_leek_pot: (g) => { const v = pot(); add(g, [...v.parts, ...surface(v, C.green, C.lime, [C.tan, C.cream])], flatFish('pond_loach', 1.25, at(0.02, 0, v.top + 0.08)), crop('leek', 0.75, at(0.1, -0.3, v.top - 0.05), 0.6)); },
  catfish_chowder: (g) => { const v = bowl(); add(g, [...v.parts, ...surface(v, C.cream, C.white, [C.sand, C.forest, C.sand])], flatFish('moss_catfish', 1.25, at(0.02, 0, v.top + 0.08))); },
  glowgill_broth: (g) => { const v = bowl(); add(g, [...v.parts, ...surface(v, C.butter, C.cream, [C.cream])], flatFish('glowgill', 1.25, at(0.02, 0, v.top + 0.08)), crop('brown_cap', 0.5, at(0.1, -0.35, v.top - 0.04), 0.3)); },
  frostfin_on_leeks: (g) => {
    const v = plate(C.sky);
    add(g, [...v.parts, ...[[-0.35, 0.1], [-0.1, 0.1], [0.15, 0.1], [0.4, 0.1]].map(([f, r]): Part => ({ geo: ca(0.07, 0.5), c: C.lime, p: at(f!, r!, v.top + 0.06), r: [PI / 2, ISO_YAW0, 0] }))],
      fish('frostfin_char', 1.4, at(0.05, -0.05, v.top + 0.35), 0.1));
  },
  peppered_pike: (g) => {
    const v = plate();
    add(g, [...v.parts, ...[[0.4, 0.4], [-0.4, 0.35], [0.45, -0.4], [-0.15, 0.5]].map(([f, r]): Part => ({ geo: sp(0.05), c: C.ink, p: at(f!, r!, v.top + 0.05) }))],
      fish('stripe_pike', 1.5, at(0.05, 0, v.top + 0.33), 0.12), crop('pepper', 0.55, at(-0.35, -0.45, v.top), 0.4));
  },
  sturgeon_roast: (g) => {
    const v = plate(C.plum);
    add(g, [...v.parts, ...glazeDrips(v.top + 0.25), ...garnish(v)], fish('glass_sturgeon', 1.6, at(0.05, 0, v.top + 0.36), 0.12), crop('honey_root', 0.6, at(-0.3, 0.45, v.top), 0.3));
  },
  // MI-8 FIELD AND CASK: each dish shows its new crop (the farm's harvested model, same-model rule).
  barley_broth: (g) => {
    const v = bowl();
    add(g, [...v.parts, ...surface(v, C.sand, C.cream, [C.cream, C.butter, C.cream, C.butter]), ...[[0.3, 0.25], [-0.25, 0.35]].map(([f, r]): Part => ({ geo: to(0.12, 0.05), c: C.green, p: at(f!, r!, v.top + 0.04), r: [PI / 2, 0, 0] }))],
      crop('barley', 0.95, at(-0.2, -0.25, v.top - 0.05), 0.5));
  },
  parsnip_mash: (g) => {
    const v = bowl();
    add(g, [...v.parts, { geo: cap(0.72, 1), c: C.cream, p: [0, v.top - 0.04, 0], s: [1, 0.5, 1] }, { geo: new THREE.BoxGeometry(0.26, 0.12, 0.26), c: C.butter, p: [0, v.top + 0.36, 0], r: [0, 0.5, 0] }, ...steam(v.top + 0.2)],
      crop('parsnip', 0.85, at(-0.25, 0.3, v.top + 0.05), -0.9));
  },
  stuffed_cabbage: (g) => {
    const v = plate(C.forest);
    add(g, [...v.parts, ...[-0.32, 0.05, 0.42].map((r, i): Part => ({ geo: ca(0.2, 0.45), c: i % 2 ? C.green : C.lime, p: at(0.25, r, v.top + 0.2), r: [PI / 2, ISO_YAW0 + 0.12, 0] })), { geo: sp(0.22), c: C.red, p: at(0.25, 0.05, v.top + 0.42), s: [2.2, 0.2, 0.9] }],
      crop('cabbage', 0.7, at(-0.35, -0.1, v.top), 0.1));
  },
  squash_bake: (g) => {
    const v = pieDish();
    add(g, [...v.parts, { geo: cy(0.82, 0.82, 0.06, 36), c: C.butter, p: [0, v.top, 0] }, ...[[0.3, 0.3], [-0.3, 0.25], [0.35, -0.3], [-0.25, -0.35]].map(([f, r]): Part => ({ geo: cap(0.2, 1), c: C.amber, p: at(f!, r!, v.top + 0.02), s: [1.2, 0.6, 1] })), ...garnish(v)],
      crop('butter_squash', 1.0, at(-0.05, 0, v.top + 0.05), 0.15));
  },
  plum_dumplings: (g) => {
    const v = bowl();
    add(g, [...v.parts, ...surface(v, C.plum, C.orchid), ...[[0.2, 0.3], [-0.25, 0.2], [0.1, -0.3]].map(([f, r]): Part => ({ geo: sp(0.26), c: C.white, p: at(f!, r!, v.top + 0.12), s: [1, 0.8, 1] })), { geo: sp(0.08), c: C.cream, p: at(0.25, 0.2, v.top + 0.32) }],
      crop('hedge_plum', 0.65, at(-0.35, -0.35, v.top + 0.02), 0.2));
  },
  emberroot_roast: (g) => {
    const v = plate(C.wine);
    add(g, [...v.parts, ...glazeDrips(v.top + 0.25), ...[[0.45, 0.35], [0.5, -0.3], [-0.4, 0.45]].map(([f, r], i): Part => ({ geo: sp(0.07), c: i % 2 ? C.butter : C.orange, p: at(f!, r!, v.top + 0.5 + i * 0.12) }))],
      crop('emberroot', 1.2, at(0, -0.1, v.top), 0.2), crop('parsnip', 0.7, at(-0.2, 0.4, v.top + 0.05), -1.0));
  },
  // MI-12b SHORE SUPPER (18 Dec): each dish shows its MI-12 fish (the bag fish, same-model rule). Rare things look rare: the three
  // ultra rare dishes sit on a GOLD-rimmed plate or bowl with gold flecks; the Northlight supper adds an aurora ribbon over the char.
  sunspot_fry: (g) => {
    const v = plate();
    add(g, [...v.parts, ...[[0.35, -0.4], [-0.3, -0.4], [0.4, 0.4]].map(([f, r]): Part => ({ geo: new THREE.BoxGeometry(0.24, 0.16, 0.24), c: C.amber, p: at(f!, r!, v.top + 0.1), r: [0, f! * 3, 0.2] })),
      { geo: cy(0.16, 0.16, 0.04, 16), c: C.butter, p: at(-0.35, 0.45, v.top + 0.05) }, ...garnish(v)],
      fish('sunspot_bream', 1.3, at(0.05, 0, v.top + 0.34), 0.12), crop('potato', 0.55, at(-0.4, -0.05, v.top), 0.2));
  },
  shiner_glaze: (g) => {
    const v = plate(C.rust);
    add(g, [...v.parts, ...glazeDrips(v.top + 0.25), ...[[0.45, 0.4], [-0.35, 0.45]].map(([f, r]): Part => ({ geo: sp(0.06), c: C.red, p: at(f!, r!, v.top + 0.06) }))],
      fish('ember_shiner', 0.95, at(0.15, -0.2, v.top + 0.3), 0.15), fish('ember_shiner', 0.95, at(-0.15, 0.25, v.top + 0.3), -0.15), crop('carrot', 0.6, at(-0.4, -0.35, v.top), -1.0));
  },
  mistveil_soup: (g) => {
    const v = bowl();
    add(g, [...v.parts, ...surface(v, C.silver, C.white, [C.green, C.cream, C.green]), ...[[0.3, 0.25], [-0.25, 0.35]].map(([f, r]): Part => ({ geo: to(0.12, 0.05), c: C.lime, p: at(f!, r!, v.top + 0.04), r: [PI / 2, 0, 0] }))],
      flatFish('mistveil_roach', 1.25, at(0.02, 0, v.top + 0.08)));
  },
  tench_pie: (g) => {
    const v = pieDish();
    add(g, [...v.parts, ...crust(v.top, C.sand, C.forest, false), ...[[0.45, 0.35], [-0.4, -0.4]].map(([f, r]): Part => ({ geo: sp(0.12), c: C.lime, p: at(f!, r!, v.top + 0.2), s: [1.3, 0.4, 0.9] }))],
      flatFish('clover_tench', 1.25, at(0.12, 0, v.top + 0.27)), crop('cabbage', 0.5, at(-0.45, 0.4, v.top), 0.2));
  },
  stormwhisker_stew: (g) => {
    const v = bowl();
    add(g, [...v.parts, { geo: to(0.79, 0.07), c: C.amber, p: [0, 0.6, 0], r: [PI / 2, 0, 0] }, ...surface(v, C.sky, C.cyan, [C.sand, C.cream]), ...goldFlecks(v.top + 0.55)],
      flatFish('stormwhisker', 1.25, at(0.02, 0, v.top + 0.08)));
  },
  gar_steak: (g) => {
    const v = plate(C.amber, C.cream);
    add(g, [...v.parts, ...[-0.3, 0, 0.3].map((r): Part => ({ geo: ca(0.03, 0.9), c: C.walnut, p: at(0, r, v.top + 0.03), r: [PI / 2, ISO_YAW0, 0] })), ...goldFlecks(v.top + 0.55)],
      fish('lodestone_gar', 1.6, at(0.05, 0, v.top + 0.34), 0.1), crop('parsnip', 0.65, at(-0.3, 0.45, v.top + 0.05), -1.0));
  },
  koi_glaze: (g) => {
    const v = plate(C.amber, C.cream);
    add(g, [...v.parts, ...glazeDrips(v.top + 0.25), ...goldFlecks(v.top + 0.55)],
      fish('mirage_koi', 1.4, at(0.05, -0.05, v.top + 0.35), 0.12), crop('berry', 0.45, at(-0.35, 0.45, v.top), 0.2), crop('berry', 0.4, at(-0.45, 0.2, v.top), -0.3));
  },
  northlight_supper: (g) => {
    const v = plate(C.amber, C.white);
    add(g, [...v.parts, ...[[-0.35, 0.1], [-0.1, 0.1], [0.15, 0.1], [0.4, 0.1]].map(([f, r]): Part => ({ geo: ca(0.07, 0.5), c: C.lime, p: at(f!, r!, v.top + 0.06), r: [PI / 2, ISO_YAW0, 0] })),
      // the aurora: two thin bent ribbons (cyan over orchid) arching over the fish, and gold flecks
      { geo: to(0.7, 0.05, PI), c: C.cyan, p: at(-0.1, 0, v.top + 0.15), r: [0, ISO_YAW0 + 0.12, 0] },
      { geo: to(0.58, 0.045, PI), c: C.orchid, p: at(-0.1, 0, v.top + 0.15), r: [0, ISO_YAW0 + 0.12, 0] }, ...goldFlecks(v.top + 0.8)],
      fish('northlight_char', 1.4, at(0.05, -0.05, v.top + 0.36), 0.1), crop('butter_squash', 0.5, at(-0.35, -0.45, v.top), 0.2));
  },
  // MI-15 HEARTH SUPPER (18 Dec): six winter supper dishes, each showing its crops (same-model rule). The ultra rare ember hearth pie
  // has the gold flecks of the ultra rare dishes and a glowing ember-orange crust.
  hearth_porridge: (g) => {
    const v = bowl();
    add(g, [...v.parts, ...surface(v, C.cream, C.sand, [C.butter, C.cream]), { geo: sp(0.12), c: C.amber, p: at(0.15, 0.1, v.top + 0.06), s: [1.4, 0.4, 1] }],
      crop('carrot', 0.7, at(-0.2, -0.3, v.top - 0.05), 0.9), crop('barley', 0.8, at(-0.25, 0.3, v.top - 0.05), -0.5));
  },
  root_hash: (g) => {
    const v = plate(C.rust, C.cream);
    add(g, [...v.parts, ...[[0.35, -0.4, C.amber], [-0.3, -0.35, C.sand], [0.4, 0.35, C.cream], [0.05, 0.45, C.amber], [-0.4, 0.2, C.sand]].map(([f, r, c]): Part => ({ geo: new THREE.BoxGeometry(0.22, 0.16, 0.22), c: c as string, p: at(f as number, r as number, v.top + 0.1), r: [0, (f as number) * 3, 0.2] })), ...garnish(v)],
      crop('turnip', 0.75, at(-0.05, -0.05, v.top), 0.2), crop('onion', 0.5, at(0.3, 0.1, v.top), -0.3));
  },
  winter_roots_bake: (g) => {
    const v = pieDish();
    add(g, [...v.parts, { geo: cy(0.82, 0.82, 0.06, 36), c: C.butter, p: [0, v.top, 0] }, ...[[0.3, 0.3, C.wine], [-0.3, 0.25, C.cream], [0.35, -0.3, C.orange], [-0.25, -0.35, C.wine]].map(([f, r, c]): Part => ({ geo: cap(0.2, 1), c: c as string, p: at(f as number, r as number, v.top + 0.02), s: [1.2, 0.6, 1] })), ...steam(v.top)],
      crop('beet', 0.8, at(-0.05, 0, v.top + 0.05), 0.2));
  },
  spiced_plum_pudding: (g) => {
    const v = plate(C.plum, C.cream);
    add(g, [...v.parts, { geo: cap(0.55, 1), c: C.plum, p: [0, v.top, 0], s: [1, 0.9, 1] }, { geo: cap(0.4, 0.6), c: C.cream, p: [0, v.top + 0.32, 0], s: [1, 0.5, 1] }, ...glazeDrips(v.top + 0.3),
      { geo: sp(0.08), c: C.red, p: at(0, 0, v.top + 0.55) }, { geo: sp(0.08), c: C.green, p: at(0.08, 0.12, v.top + 0.55), s: [1.4, 0.4, 0.8] }],
      crop('hedge_plum', 0.5, at(-0.4, -0.4, v.top), 0.2), crop('berry', 0.4, at(0.4, 0.45, v.top), -0.3));
  },
  pepper_pot: (g) => {
    const v = pot();
    add(g, [...v.parts, ...surface(v, C.red, C.orange, [C.sand, C.cream, C.red])], crop('pepper', 0.9, at(0.05, -0.15, v.top - 0.1), 0.4));
  },
  ember_hearth_pie: (g) => {
    const v = pieDish();
    add(g, [...v.parts, ...crust(v.top, C.amber, C.orange), ...[[0.3, 0.2], [-0.25, -0.3], [0.05, 0.4]].map(([f, r]): Part => ({ geo: sp(0.07), c: C.red, p: at(f!, r!, v.top + 0.3) })), ...goldFlecks(v.top + 0.6)],
      crop('emberroot', 0.9, at(0.05, 0.05, v.top + 0.35), 0.3), crop('pumpkin', 0.5, at(-0.4, 0.4, v.top), 0.2));
  },
  // LEARNING RECIPES R4 (24 Dec): twelve dishes to look forward to. Each has ONE thing no other dish has (a salt crust, a kelp curl, a bone,
  // the frog pot, a half-moon pasty, a cake stack, a plank); the two ultra rare ones are feasts on a gold rim with gold flecks.
  salt_crust_potatoes: (g) => {
    const v = plate(C.sky);
    // long potatoes lying in a bed of salt, the crust only on their backs, one broken open and steaming
    const spud = (f: number, r: number, turn: number): Part[] => [
      { geo: sp(0.34), c: C.clay, p: at(f, r, v.top + 0.3), s: [1.55, 0.86, 1], r: [0, turn, 0] },
      { geo: cap(0.35, 0.55), c: C.white, p: at(f, r, v.top + 0.31), s: [1.5, 0.9, 1], r: [0, turn, 0] },
    ];
    add(g, [...v.parts, { geo: cy(0.76, 0.84, 0.12, 28), c: C.silver, p: [0, v.top + 0.05, 0] }, ...spud(-0.38, 0.12, ISO_YAW0 + 0.3), ...spud(0.05, -0.42, ISO_YAW0 - 0.7),
      { geo: sp(0.36), c: C.clay, p: at(0.26, 0.36, v.top + 0.3), s: [1.4, 0.9, 1], r: [0, ISO_YAW0 + 0.6, 0] },
      { geo: sp(0.27), c: C.butter, p: at(0.36, 0.34, v.top + 0.42), s: [1.3, 0.8, 0.9], r: [0, ISO_YAW0 + 0.6, 0] }, { geo: rb(0.2, 0.09, 0.2, 0.03), c: C.white, p: at(0.38, 0.32, v.top + 0.66), r: [0.2, 0.5, 0] },
      ...[[0.62, -0.1], [0.55, 0.72], [0.45, -0.72], [-0.3, 0.75]].map(([f, r]): Part => ({ geo: rb(0.17, 0.17, 0.17, 0.03), c: C.white, p: at(f!, r!, v.top + 0.16), r: [0.3, f! * 5, 0.2] })), ...garnish(v, v.top + 0.66)]);
  },
  kelp_barley_broth: (g) => {
    const v = bowl();
    add(g, [...v.parts, ...surface({ ...v, hot: false }, C.forest, C.green, [C.butter, C.cream, C.butter, C.cream]),
      ...[[0, -0.42, 0.95, C.green], [-0.3, -0.12, 0.75, C.lime]].map(([f, r, h, c]): Part => {
        const [x, , z] = at(f as number, r as number, 0);
        const y = v.top - 0.05;
        const H = h as number;
        return { geo: taper([[x, y, z, 0.13], [x - 0.14, y + H * 0.35, z + 0.14, 0.15], [x + 0.1, y + H * 0.7, z - 0.1, 0.13], [x - 0.06, y + H, z + 0.06, 0.04]], 24, 10), c: c as string };
      })], crop('barley', 1.0, at(-0.1, 0.4, v.top - 0.05), -0.45));
  },
  minted_mash: (g) => {
    const v = bowl();
    add(g, [...v.parts, { geo: cap(0.74, 1), c: C.cream, p: [0, v.top - 0.04, 0], s: [1, 0.6, 1] }, { geo: cap(0.46, 1), c: C.white, p: at(-0.05, 0, v.top + 0.24), s: [1, 0.6, 1] },
      ...[[0.42, 0.25], [0.3, -0.42], [0.55, -0.08]].map(([f, r]): Part => ({ geo: sp(0.08), c: C.green, p: at(f!, r!, v.top + 0.26), s: [1.4, 0.5, 1] })),
      ...[-1.05, 1.05, 0].map((lean, i): Part => ({ geo: ext([[0, 0], [0.2, 0.22], [0.2, 0.45], [0, 0.75], [-0.2, 0.45], [-0.2, 0.22]], 0.05, 0.04), c: i === 2 ? C.lime : C.green, p: at(0.05, 0, v.top + 0.45 + (i === 2 ? 0.05 : 0)), r: [0, ISO_YAW0 + 0.12, lean] }))]);
  },
  bone_broth: (g) => {
    const v = bowl();
    add(g, [...v.parts, ...surface({ ...v, hot: false }, C.sand, C.cream, [C.lime, C.green, C.lime]), ...bone(at(-0.12, -0.08, v.top + 0.42), 1.25, -0.5)], crop('cabbage', 0.55, at(-0.1, 0.5, v.top - 0.06), 0.1));
  },
  salt_baked_dace: (g) => {
    const v = plate(C.steel);
    add(g, [...v.parts, { geo: sp(0.7), c: C.white, p: at(-0.12, 0, v.top + 0.04), s: [1.2, 0.35, 1] },
      ...[[0.5, -0.45], [0.55, 0.1], [0.42, 0.55], [-0.3, 0.62], [-0.4, -0.6]].map(([f, r], i): Part => ({ geo: rb(0.18, 0.18, 0.18, 0.03), c: i % 2 ? C.white : C.silver, p: at(f!, r!, v.top + 0.12), r: [0.3, i, 0.2] })),
      { geo: cy(0.18, 0.18, 0.05, 16), c: C.butter, p: at(0.62, -0.16, v.top + 0.1), r: [0.3, 0, 0.2] }, { geo: cy(0.18, 0.18, 0.05, 16), c: C.amber, p: at(0.6, 0.36, v.top + 0.08) }],
      fish('silver_dace', 1.45, at(0.05, 0, v.top + 0.5), 0.12));
  },
  miners_pasty: (g) => {
    // the half-moon a miner takes along: a fat crust with a crimped edge, one end broken open over mushroom and potato
    const face = new THREE.Group();
    const arcPts: [number, number][] = Array.from({ length: 17 }, (_, i) => [0.86 * Math.cos((i / 16) * PI), 0.78 * Math.sin((i / 16) * PI)]);
    face.add(meshes([{ geo: ext(arcPts, 0.3, 0.16), c: C.sand, p: [0, 0, 0] },
      ...Array.from({ length: 11 }, (_, i): Part => ({ geo: sp(0.16), c: i % 2 ? C.tan : C.oak, p: [0.94 * Math.cos((i / 10) * PI), 0.86 * Math.sin((i / 10) * PI), 0], s: [1, 1, 1.15] })),
      ...[-0.3, 0, 0.3].map((x): Part => ({ geo: ca(0.04, 0.2), c: C.walnut, p: [x, 0.42, 0.32], r: [0, 0, -0.5] })),
      { geo: sp(0.16), c: C.butter, p: [-0.42, 0.24, 0.27], s: [1.4, 0.7, 0.4] }]));
    face.rotation.set(-0.25, ISO_YAW0 + 0.12, 0, 'YXZ');
    face.position.set(...at(0.1, 0, 0.32));
    const board = [{ geo: cy(1, 1, 0.14, 36), c: C.walnut, p: [0, 0, 0] as V3 }, { geo: cy(0.9, 0.9, 0.04, 36), c: C.oak, p: [0, 0.08, 0] as V3 }];
    add(g, [...board, ...[[0.62, -0.42], [0.72, -0.2]].map(([f, r]): Part => ({ geo: rb(0.14, 0.14, 0.14, 0.03), c: C.white, p: at(f!, r!, 0.17), r: [0, f! * 4, 0.2] }))], face, crop('brown_cap', 0.5, at(0.52, 0.55, 0.1), 0.2));
  },
  honey_cakes: (g) => {
    const v = plate(C.oak);
    const cake = (y: number, dx: number): Part[] => [{ geo: cy(0.56, 0.58, 0.2, 28), c: C.sand, p: at(0, dx, y) }, { geo: to(0.52, 0.1), c: C.clay, p: at(0, dx, y - 0.03), r: [PI / 2, 0, 0] }];
    add(g, [...v.parts, ...cake(v.top + 0.13, 0.04), ...cake(v.top + 0.41, -0.05), ...cake(v.top + 0.69, 0.02),
      { geo: cap(0.56, 1), c: C.amber, p: [0, v.top + 0.77, 0], s: [1, 0.26, 1] },
      ...[[-0.36, 0.38], [0.05, 0.62], [0.36, 0.3]].map(([r, len]): Part => ({ geo: ca(0.085, len!), c: C.amber, p: at(Math.sqrt(0.36 - r! * r!), r!, v.top + 0.8 - len! / 2) })),
      { geo: cy(0.24, 0.24, 0.16, 6), c: C.orange, p: at(0, 0, v.top + 0.98) }, { geo: cy(0.16, 0.16, 0.18, 6), c: C.butter, p: at(0, 0, v.top + 0.98) },
      { geo: ca(0.04, 0.18), c: C.white, p: at(0.5, -0.12, v.top + 0.84), r: [0, 0, PI / 2] }]);
  },
  smoked_trout: (g) => {
    // served on the driftwood it was smoked on, not on a plate
    const plank = new THREE.Group();
    plank.add(meshes([{ geo: rb(2.0, 0.2, 0.86, 0.08), c: C.walnut }, { geo: rb(1.9, 0.06, 0.24, 0.03), c: C.tan, p: [0, 0.1, 0.2] }, { geo: rb(1.8, 0.06, 0.2, 0.03), c: C.tan, p: [0.04, 0.1, -0.18] }, { geo: sp(0.1), c: C.ink, p: [0.82, 0.1, 0], s: [1, 0.5, 1] }]));
    plank.rotation.y = ISO_YAW0 + 0.12 + 0.12;
    add(g, [...[[0.12, -0.42], [0.2, 0], [0.12, 0.42]].map(([f, r], i): Part => ({ geo: sp(0.28), c: i % 2 ? C.lime : C.green, p: at(f!, r!, 0.14), s: [1.3, 0.35, 0.8], r: [0, i * 0.9, 0] })),
      { geo: taper([[...at(-0.3, -0.2, 0.7), 0.07], [...at(-0.3, -0.35, 1.0), 0.08], [...at(-0.3, -0.12, 1.25), 0.07], [...at(-0.3, -0.25, 1.5), 0.02]] as [number, number, number, number][], 20, 8), c: C.silver }],
      plank, fish('copper_trout', 1.7, at(0.12, 0, 0.5), 0.1));
  },
  puddocks_stew: (g) => {
    // Puddock's own pot: a round green frog with two eyes on the rim (the frog of the story), the stew in its open top
    const v = pot();
    const parts = v.parts.map((p): Part => (p.c === C.slate ? { ...p, c: C.green } : p.c === C.steel ? { ...p, c: C.lime } : p.c === C.dusk ? { ...p, c: C.forest } : p));
    const eyes = [-0.36, 0.36].flatMap((r): Part[] => [
      { geo: sp(0.22), c: C.lime, p: at(0.62, r, v.top + 0.12) }, { geo: sp(0.16), c: C.white, p: at(0.72, r, v.top + 0.17) }, { geo: sp(0.09), c: C.black, p: at(0.85, r, v.top + 0.18) },
    ]);
    const smile = [-0.3, -0.15, 0, 0.15, 0.3].map((r): Part => ({ geo: sp(0.055), c: C.pine, p: at(Math.sqrt(0.63 - r * r), r, 0.12 + r * r * 1.6) }));
    add(g, [...parts, ...eyes, ...smile, ...surface({ ...v, hot: false }, C.walnut, C.oak, [C.sand, C.sand, C.butter, C.sand, C.orange]), ...bone(at(-0.35, 0.05, v.top + 0.42), 1.05, -0.55)]);
  },
  full_garden_pie: (g) => {
    // the garden stands in it: a lattice crust, and whole vegetables coming out of the middle
    const v = pieDish();
    const bars = [-0.42, 0, 0.42].flatMap((d): Part[] => [0, PI / 2].map((a): Part => ({ geo: rb(2 * Math.sqrt(0.66 - d * d), 0.1, 0.17, 0.04), c: a ? C.sand : C.peach, p: [Math.sin(a) * d, v.top + 0.08 + (a ? 0.04 : 0), Math.cos(a) * d], r: [0, a, 0] })));
    const rim = Array.from({ length: 16 }, (_, i): Part => ({ geo: sp(0.13), c: i % 2 ? C.sand : C.tan, p: [0.86 * Math.cos((i / 16) * PI * 2), v.top + 0.03, -0.86 * Math.sin((i / 16) * PI * 2)] }));
    add(g, [...v.parts, { geo: cy(0.82, 0.82, 0.06, 36), c: C.orange, p: [0, v.top, 0] }, ...bars, ...rim],
      crop('pumpkin', 0.85, at(0.08, -0.1, v.top + 0.08), 0), crop('cabbage', 0.6, at(-0.1, 0.55, v.top + 0.08), 0), crop('carrot', 0.85, at(-0.4, -0.5, v.top + 0.2), 0.5));
  },
  lantern_feast: (g) => {
    // ULTRA RARE: a carp on a night-blue dish with a gold rim, glowcaps lit along the front
    const v = plate(C.amber, C.navy);
    add(g, [...v.parts, ...[[-0.45, -0.5], [-0.5, 0.5]].map(([f, r], i): Part => ({ geo: sp(0.26), c: i % 2 ? C.lime : C.green, p: at(f!, r!, v.top + 0.12), s: [1.4, 0.35, 0.8], r: [0, i * 1.1, 0] })),
      ...[[0.5, -0.5, 0.2], [0.68, 0.02, 0.17], [0.5, 0.52, 0.2]].flatMap(([f, r, s]): Part[] => [
        { geo: cy(0.07, 0.09, 0.26, 10), c: C.white, p: at(f!, r!, v.top + 0.13) }, { geo: cap(s! * 1.15, 1), c: C.cyan, p: at(f!, r!, v.top + 0.22), s: [1, 0.85, 1] }, { geo: sp(0.05), c: C.white, p: at(f! + 0.13, r! - 0.05, v.top + 0.36) },
      ]), ...goldFlecks(v.top + 1.1)],
      fish('lantern_carp', 1.6, at(-0.1, 0, v.top + 0.72), 0.1));
  },
  long_table_roast: (g) => {
    // ULTRA RARE: one huge honey-glazed emberroot for a full table, pumpkins at its side, on a gold platter
    const v = plate(C.butter, C.amber);
    const right = ISO_YAW0 + 0.12;
    add(g, [...v.parts, { geo: cy(0.78, 0.78, 0.04, 32), c: C.cream, p: [0, v.top + 0.02, 0] },
      { geo: sp(0.5), c: C.wine, p: at(-0.05, 0, v.top + 0.42), s: [1.45, 0.9, 1], r: [0, right, 0] },
      { geo: cap(0.52, 0.72), c: C.orange, p: at(-0.05, 0, v.top + 0.43), s: [1.43, 0.93, 1.02], r: [0, right, 0] },
      ...[[-0.42, 0.5], [-0.14, 0.36], [0.14, 0.5], [0.42, 0.38]].map(([r, y]): Part => ({ geo: ca(0.075, 0.24), c: C.orange, p: at(0.4 - r! * r! * 0.4, r!, v.top + y!) })),
      { geo: ca(0.07, 0.4), c: C.butter, p: at(0.12, -0.2, v.top + 0.86), r: [0, right, PI / 2 + 0.12] }, { geo: sp(0.07), c: C.white, p: at(0.2, 0.2, v.top + 0.83) },
      ...[-0.5, 0, 0.5].map((lean): Part => ({ geo: co(0.11, 0.55, 8), c: lean ? C.green : C.lime, p: at(-0.05, 0.8 + (lean ? 0 : 0.06), v.top + 0.66 + lean * 0.1), r: [0, right, -1.0 + lean] })),
      ...[[0.62, -0.05], [0.55, -0.35], [0.58, 0.28]].map(([f, r], i): Part => ({ geo: sp(0.16), c: i % 2 ? C.green : C.lime, p: at(f!, r!, v.top + 0.1), s: [1.4, 0.4, 0.9], r: [0, i, 0] })), ...goldFlecks(v.top + 1.05)],
      crop('pumpkin', 0.55, at(0.42, 0.66, v.top), 0), crop('pumpkin', 0.5, at(0.4, -0.68, v.top), 0));
  },
};
/** A bone standing out of a dish (its ends are the read): in the camera plane, `len` long, leaning by `roll`. */
function bone(p: V3, len: number, roll: number): Part[] {
  const right = at(0, 1, 0);
  const place = (u: number, w: number): V3 => {
    const x = u * Math.cos(roll) - w * Math.sin(roll);
    return [p[0] + right[0] * x, p[1] + u * Math.sin(roll) + w * Math.cos(roll), p[2] + right[2] * x];
  };
  const h = len / 2 - 0.12;
  return [
    { geo: ca(0.1, len - 0.3), c: C.cream, p, r: [0, ISO_YAW0 + 0.12, roll + PI / 2] },
    ...[[-h, 0.12], [-h, -0.12], [h, 0.12], [h, -0.12]].map(([u, w]): Part => ({ geo: sp(0.17), c: C.white, p: place(u!, w!) })),
  ];
}
/** Ultra rare dishes (MI-12b): three small gold flecks floating over the food (the bag's 'this is special' read). */
function goldFlecks(y: number): Part[] {
  return [[0.25, -0.5, 0], [-0.3, 0.55, 0.15], [0.15, 0.6, 0.35], [-0.1, -0.55, 0.3]].map(([f, r, dy]): Part => ({ geo: ic(0.11), c: C.butter, p: at(f!, r!, y + dy!) }));
}

/** The free-slot templates: root_pot / root_roast / fruit_glaze / fish_pie + member. */
function slotDish(id: string, g: THREE.Group): boolean {
  const m = /^(root_pot|root_roast|fruit_glaze|fish_pie)_(.+)$/.exec(id);
  if (!m) return false;
  const [, t, member] = m as unknown as [string, string, string];
  if (t === 'root_pot') {
    const v = pot();
    const [a, b] = cropCols(member);
    add(g, [...v.parts, ...surface(v, a, b, [b, a, C.sand])], crop(member, 1.1, at(0.05, -0.1, v.top - 0.1), 0.35));
  } else if (t === 'root_roast') {
    const v = plate(C.rust, C.cream); // critic R1: a clay plate hid orange roots
    const [a] = cropCols(member);
    add(g, [...v.parts, ...[[0.4, 0.45], [-0.35, 0.45], [0.45, -0.45]].map(([f, r]): Part => ({ geo: new THREE.BoxGeometry(0.24, 0.18, 0.24), c: a, p: at(f!, r!, v.top + 0.1), r: [0, f! * 3, 0.2] })), ...garnish(v)],
      crop(member, 1.1, at(-0.05, -0.05, v.top), 0.2));
  } else if (t === 'fruit_glaze') {
    const v = plate(C.amber);
    add(g, [...v.parts, { geo: cy(0.6, 0.6, 0.02, 28), c: C.butter, p: [0, v.top + 0.02, 0] }, ...glazeDrips(v.top + 0.35), { geo: sp(0.08), c: C.white, p: at(0.4, -0.3, v.top + 0.75) }],
      crop(member, 1.1, at(0, 0, v.top), 0.15));
  } else {
    const v = pieDish();
    add(g, [...v.parts, ...crust(v.top, C.sand, C.oak, false), ...(BROWN_FISH.has(member) ? [{ geo: sp(0.56), c: C.cream, p: at(0.1, 0, v.top + 0.14), s: [1.35, 0.4, 0.95], r: [0, ISO_YAW0 + 0.12, 0] } satisfies Part] : [])], flatFish(member, 1.3, at(0.12, 0, v.top + 0.27)));
  }
  return true;
}

const FLAT = /^(roasted_turnip|grilled_perch|onion_tart|pepper_roast|cap_skewers|sunmelon_tart|honeyed_roots|root_roast_.+|fruit_glaze_.+|mudfin_fritters|minnow_skewers|smoked_dace|frostfin_on_leeks|peppered_pike|sturgeon_roast|stuffed_cabbage|emberroot_roast|sunspot_fry|shiner_glaze|gar_steak|koi_glaze|northlight_supper|root_hash|spiced_plum_pudding|salt_crust_potatoes|salt_baked_dace|smoked_trout|lantern_feast|long_table_roast)$/;
/** The dish charm model for a food id, or null. */
export function dishModel(id: string): THREE.Group | null {
  const g = new THREE.Group();
  g.name = `dish:${id}`;
  const f = FIXED[id];
  if (f) f(g);
  else if (!slotDish(id, g)) return null;
  // critic R1: plates and tarts read as thin flat ellipses at 32 px; tipped a little toward the camera (like the rug icons) they show
  // their food as a rounder disc and fill the square
  if (FLAT.test(id)) {
    g.rotateOnWorldAxis(new THREE.Vector3(Math.cos(ISO_YAW0 + 0.12), 0, -Math.sin(ISO_YAW0 + 0.12)), 0.2);
    const outer = new THREE.Group();
    outer.add(g);
    return outer;
  }
  return g;
}
/** Every fixed dish this file draws (the slot dishes come from shared slotRecipes ids). */
export const FIXED_DISH_IDS: readonly string[] = Object.keys(FIXED);
