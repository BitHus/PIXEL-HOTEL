// OUTSIDE (24 Dec, 'Modellen opnieuw' round 24 dec, top item): what stands around the tavern and around your own hotel room. It was a dark empty
// field with one spruce over and over. This is the PLAN: plain numbers from the room's size, the same every time; yard3d.ts draws it.
// - 'village': the tavern stands on a green in a village. A yard with a fence, a cobbled ring lane, neighbours' houses that look at the tavern, a
//   street from the front door to the town, a well, an orchard, a mill on the hill, more roofs and woods behind.
// - 'garden': your room lies in the walled garden of the Grand Hotel. A paved walk, clipped hedges, a basin, the hotel's own wings round it.
// THE SIGHT RULE: the camera looks down at 30 degrees and can stand on any side, so whatever stands outside is sometimes IN FRONT of the room.
// Its top may be at most `sightTop(out)` high, or it would hide a guest or a door (yardPlan.test.ts measures every piece). Looks only: no cell,
// THE TREES (owner 24 Dec: "mini trees everywhere, that is strange") are real trees: at least twice as tall as a doll, up to a house's roof. Where a
// tree of that size would hide the room there stands no tree at all; a small one is never used to fill a gap.
// No rule, nothing to tap. Coordinates: world units, x east, z south, the room's floor from (0, 0) to (w, h); y 0 = the ground outside.
import type { HouseFront, TownBuilding } from '@pixel-hotel/shared';
import { ISO_PITCH } from '../core/isoCamera.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';

/** The ground outside lies this far under the room's floor. */
export const YARD_Y = -0.65;
/** How high (from the ground outside) a thing may be that stands `out` units from the room. */
export const sightTop = (out: number): number => -YARD_Y + Math.max(0, out) * Math.tan(ISO_PITCH);

export type YardTheme = 'village' | 'garden' | 'court';
export interface YardRoom {
  theme: YardTheme;
  w: number;
  h: number;
  /** The middle of the front door, on the south wall. */
  doorX: number;
  /** True for a floor cell (the tavern is not a plain rectangle). */
  inside(c: number, r: number): boolean;
}
export interface YardTree { kind: 'oak' | 'birch' | 'apple' | 'pine'; x: number; z: number; s: number; far: boolean }
export interface YardProp { kind: string; x: number; z: number; w: number; d: number; yaw: number }
export interface YardRoad { pts: [number, number][]; w: number }
export interface YardPlan {
  homes: TownBuilding[];
  trees: YardTree[];
  bushes: { x: number; z: number; s: number }[];
  props: YardProp[];
  fences: [number, number, number, number][];
  hedges: [number, number, number, number][];
  roads: YardRoad[];
  /** Street lanterns; `yaw` 0 = the lantern hangs to the south of its post. */
  lamps: { x: number; z: number; yaw: number }[];
  /** A lantern's small light on the ground. */
  pools: { x: number; z: number; r: number; s: number }[];
  fields: { x: number; z: number; w: number; d: number }[];
  basin: { x: number; z: number } | null;
  /** The place of the spruce that is dressed in Midwinter, and the snowman's place. */
  festive: { x: number; z: number };
  snowman: { x: number; z: number };
  /** The castle court's curtain wall (straight runs) and its corner and gate towers; empty elsewhere. */
  walls: [number, number, number, number][];
  towers: { x: number; z: number; h: number }[];
}

/** How far the castle court's wall stands from the great hall (units). */
export const COURT_WALL = 6.5;

type Side = 'north' | 'south' | 'west' | 'east';
const FRONT: Record<Side, HouseFront> = { north: 'down', south: 'up', west: 'right', east: 'left' };
/** The middle of the ring lane. */
export const LANE = 4.7;
const LANE_W = 1.7;
/** The front of the first row of houses. */
const ROW = 6.5;

/** How far (x, z) lies from the room's outline (0 = inside it). */
export const outOf = (x: number, z: number, w: number, h: number): number => Math.hypot(Math.max(0, -x, x - w), Math.max(0, -z, z - h));

const near = (pts: readonly (readonly [number, number])[], x: number, z: number): number => {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1]!, pts[i]!];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return best;
};
export const roadGap = (roads: readonly YardRoad[], x: number, z: number): number => Math.min(Infinity, ...roads.map((r) => near(r.pts, x, z) - r.w / 2));

export function planYard(o: YardRoom): YardPlan {
  const { w, h, doorX } = o;
  const [cx, cz] = [w / 2, h / 2];
  const plan: YardPlan = { walls: [], towers: [], homes: [], trees: [], bushes: [], props: [], fences: [], hedges: [], roads: [], lamps: [], pools: [], fields: [], basin: null, festive: { x: w + 3.6, z: h + 3.6 }, snowman: { x: doorX + 3.6, z: h + 2.6 } };
  /** The point `f` (-1..1) along a side, `out` from its wall. */
  const at = (side: Side, f: number, out: number): [number, number] =>
    side === 'north' ? [cx + f * (cx + 6), -out] : side === 'south' ? [doorX + f * (cx + 6), h + out] : side === 'west' ? [-out, cz + f * (cz + 6)] : [w + out, cz + f * (cz + 6)];
  /** A house whose front (`a` wide, `b` deep) looks at the room. */
  const home = (side: Side, f: number, a: number, b: number, roof: string, more: Partial<TownBuilding> = {}, out = ROW): void => {
    const [x, z] = at(side, f, out + b / 2);
    const along = side === 'north' || side === 'south';
    const [bw, bd] = along ? [a, b] : [b, a];
    plan.homes.push({ typeId: `town_h_${bw}x${bd}`, col: Math.round(x - bw / 2), row: Math.round(z - bd / 2), w: bw, d: bd, floors: 1, front: FRONT[side], roof, name: `Yard ${side} ${plan.homes.length}`, block: 'yard', ...more });
  };
  const prop = (kind: string, side: Side, f: number, out: number, pw = 1, pd = 1, yaw = 0): void => {
    const [x, z] = at(side, f, out);
    plan.props.push({ kind, x, z, w: pw, d: pd, yaw });
  };
  const lamp = (x: number, z: number, yaw: number): void => {
    plan.lamps.push({ x, z, yaw });
    plan.pools.push({ x, z, r: 1.5, s: 0.32 });
  };
  const treeAt = (kind: YardTree['kind'], x: number, z: number, s: number, far = false): void => void plan.trees.push({ kind, x, z, s, far });

  if (o.theme === 'court') {
    // THE GREAT HALL'S COURT (25 Dec): a paved court, the castle wall round it with its gate before the hall door, roofs and pines beyond.
    const M = COURT_WALL;
    const [x0, x1, z0, z1] = [-M, w + M, -M, h + M];
    plan.walls.push([x0, z0, x1, z0], [x0, z0, x0, z1], [x1, z0, x1, z1], [x0, z1, doorX - 2.4, z1], [doorX + 2.4, z1, x1, z1]);
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]] as const) plan.towers.push({ x, z, h: 3.1 });
    for (const s of [-1, 1]) plan.towers.push({ x: doorX + s * 2.6, z: z1, h: 2.5 });
    // The paving: a broad walk round the hall and the way out through the gate.
    plan.roads.push({ pts: [[-2, -2], [w + 2, -2], [w + 2, h + 2], [-2, h + 2], [-2, -2]], w: 3 }, { pts: [[doorX, h + 1], [doorX, z1 + 9]], w: 2.8 });
    for (const [x, z] of [[-3.6, -3.6], [w + 3.6, -3.6], [-3.6, h + 3.6], [w + 3.6, h + 3.6], [doorX - 2.2, h + 4.4], [doorX + 2.2, h + 4.4]] as const) lamp(x, z, 0);
    for (const [side, f] of [['north', -0.55], ['north', 0.45], ['west', -0.35], ['west', 0.55], ['east', -0.5], ['east', 0.3]] as const) home(side, f, 5, 3, f < 0 ? 'slate' : 'crimson', {}, M + 2.5);
    plan.festive = { x: w + 3.9, z: h / 2 };
    plan.snowman = { x: -3.6, z: h / 2 };
    woods(plan, w, h, M + 7);
    return plan;
  }
  if (o.theme === 'village') {
    const L = LANE;
    plan.roads.push(
      { w: LANE_W, pts: [[-L + 1.6, -L], [cx, -L - 0.25], [w + L - 1.6, -L], [w + L, -L + 1.6], [w + L + 0.2, cz], [w + L, h + L - 1.6], [w + L - 1.6, h + L], [cx, h + L + 0.2], [-L + 1.6, h + L], [-L, h + L - 1.6], [-L - 0.2, cz], [-L, -L + 1.6], [-L + 1.6, -L]] },
      { w: 1.8, pts: [[doorX, h + 1.2], [doorX, h + L]] },
      { w: 2.4, pts: [[doorX, h + L], [doorX + 0.4, h + 10], [doorX - 1.2, h + 17], [doorX + 1.5, h + 26], [doorX + 6, h + 42]] },
      { w: 1.6, pts: [[...at('north', 0.27, L)], [cx + 0.27 * (cx + 6) + 0.5, -11], [cx + 9, -20], [cx + 12, -42]] },
      { w: 1.6, pts: [[...at('west', -0.36, L)], [-12, cz - 5.4], [-22, cz - 2], [-44, cz - 6]] },
      { w: 1.6, pts: [[...at('east', 0.2, L)], [w + 13, cz + 2.4], [w + 24, cz + 7], [w + 44, cz + 5]] },
    );
    // The first row: every front looks at the tavern.
    home('north', -0.78, 4, 3, 'thatch', { shape: 'cottage' });
    home('north', -0.36, 5, 3, 'crimson', { floors: 2, extras: ['dormer'] });
    home('north', 0.56, 4, 3, 'navy', { shape: 'shop', sign: 'candle' });
    home('east', -0.74, 4, 4, 'shingle', { shape: 'barn', gable: true });
    home('east', -0.27, 4, 3, 'rust', { shape: 'cottage' });
    home('east', 0.66, 4, 4, 'red', { floors: 2 });
    home('south', -0.82, 4, 3, 'shingle', { floors: 2, shape: 'workshop', sign: 'barrel' });
    home('south', -0.42, 4, 4, 'crimson', { floors: 2, gable: true }, ROW + 1);
    home('south', 0.42, 4, 3, 'rust', { shape: 'cottage', sign: 'loaf' });
    home('south', 0.84, 4, 4, 'dusk', { floors: 2 });
    home('west', -0.78, 3, 4, 'slate', { shape: 'chapel', gable: true }, ROW + 1);
    home('west', 0.74, 4, 4, 'rust', { floors: 2 }, ROW + 1);
    // Roofs behind them, and the mill on its own.
    const far = (x: number, z: number, side: Side, roof: string, more: Partial<TownBuilding>): void => void plan.homes.push({ typeId: 'town_h_4x4', col: Math.round(x - 2), row: Math.round(z - 2), w: 4, d: 4, floors: 1, front: FRONT[side], roof, name: `Yard far ${plan.homes.length}`, block: 'yard', ...more });
    far(w + 15, -14, 'east', 'red', { floors: 2, shape: 'windmill' });
    far(-14, -11, 'west', 'rust', { shape: 'cottage' });
    far(w + 17, cz - 3, 'east', 'thatch', { shape: 'barn' });
    far(w + 14, h + 13, 'south', 'crimson', { shape: 'cottage' });
    far(doorX - 8, h + 17, 'south', 'slate', { floors: 2 });
    far(-17, cz + 4, 'west', 'thatch', { shape: 'cottage' });
    plan.fields.push({ x: w + 20, z: -6.5, w: 7, d: 6 }, { x: -20, z: -3, w: 7, d: 6 }, { x: cx + 18, z: h + 24, w: 8, d: 6 }, { x: -13, z: h + 22, w: 8, d: 6 });
    // Between the houses: a garden, a well, an orchard, hay and carts.
    prop('garden', 'north', 0.02, ROW + 1.4, 4, 3);
    prop('hay', 'east', 0.02, ROW + 1.1, 2, 2);
    prop('well', 'west', 0.36, ROW + 1, 2, 2);
    for (const [f, out] of [[-0.12, 1.4], [0.1, 1.2]] as const) treeAt('apple', ...at('west', f, ROW + out), 1.75);
    prop('posy', 'south', 0.13, ROW - 0.1, 2, 1);
    prop('bench', 'south', -0.21, ROW - 0.2, 2, 1, Math.PI);
    // The yard itself: low things by the walls.
    prop('woodpile', 'west', -0.1, 0.75, 1, 1, Math.PI / 2);
    prop('woodpile', 'west', -0.02, 0.75, 1, 1, Math.PI / 2);
    prop('barrels', 'east', 0.3, 0.9);
    prop('woodpile', 'east', 0.43, 0.75, 1, 1, Math.PI / 2);
    prop('handcart', 'east', -0.2, 1.5, 2, 1, 1.9);
    prop('bench', 'south', 0.42, 0.9, 2, 1);
    prop('barrels', 'south', 0.62, 1.1);
    prop('timber', 'north', -0.3, 1.2, 2, 1);
    prop('stump', 'north', -0.12, 1.5);
    // The nook behind the bar (the tavern is not a plain square): a kitchen garden lies in it.
    const free = (c0: number, r0: number, c1: number, r1: number): boolean => {
      for (let c = c0; c < c1; c++) for (let r = r0; r < r1; r++) if (o.inside(c, r)) return false;
      return true;
    };
    if (free(3, 0, 8, 5)) plan.props.push({ kind: 'garden', x: 5.5, z: 1.9, w: 3, d: 2, yaw: 0 }, { kind: 'barrels', x: 1.4, z: 1.6, w: 1, d: 1, yaw: 0.4 });
    // A rail fence round the yard, open at the street, at the kitchen's steps and at the lanes.
    const F = 3.1;
    plan.fences.push([-F, -F, cx + 1.4, -F], [w + F, -F, w + F, cz - 3], [w + F, cz + 4.6, w + F, h + 1.2], [-F, -F, -F, cz - 5], [-F, cz + 1.5, -F, h + F], [-F, h + F, doorX - 4.4, h + F]);
    for (const [side, f, yaw] of [['north', -0.57, 0], ['north', 0.12, 0], ['east', -0.5, -Math.PI / 2], ['east', 0.36, -Math.PI / 2], ['west', -0.52, Math.PI / 2], ['west', 0.27, Math.PI / 2], ['south', -0.2, Math.PI], ['south', 0.63, Math.PI]] as const) lamp(...at(side, f, L + 1.4), yaw);
    // LANTERNS 24 DEC: three along the path from your door into the street (it lay dark at night), by turns left and right, the arm over the path.
    for (const [dx, dz, yaw] of [[-1.75, 3.75, Math.PI / 2], [1.8, 7.4, -Math.PI / 2], [-1.9, 11.4, Math.PI / 2]] as const) lamp(doorX + dx, h + dz, yaw);
    // Trees by the lane, every one its own kind and size; the biggest at the corners.
    treeAt('oak', -7.8, -7.6, 1.9);
    plan.festive = { x: w + 7, z: h + 7 };
    treeAt('oak', -7.6, h + 7.6, 1.8);
    treeAt('birch', ...at('north', 0.92, 8.6), 1.7);
    treeAt('pine', w + 9, -7.4, 1.9);
    
    treeAt('birch', ...at('south', -0.62, 9.6), 1.75);
    for (const [side, f, out, s] of [['north', -0.05, 0.9, 0.9], ['east', 0.56, 0.9, 0.9], ['west', -0.6, 1.2, 1], ['south', -0.6, 0.9, 0.9], ['east', -0.5, 1, 0.8], ['south', 0.8, 1.1, 1], ['west', 0.55, 6.1, 1], ['north', -0.6, 7.4, 1.1]] as const) plan.bushes.push({ x: at(side, f, out)[0], z: at(side, f, out)[1], s });
  } else {
    // THE HOTEL GARDEN: a paved walk round the room, hedges, a long walk to a basin, the hotel's wings on three sides.
    const W = 1.6;
    plan.roads.push(
      { w: 1.3, pts: [[-W, -W], [w + W, -W], [w + W, h + W], [-W, h + W], [-W, -W]] },
      { w: 2, pts: [[doorX, h + 1.2], [doorX, h + 9]] },
      { w: 2, pts: [[doorX, h + 13], [doorX, h + 20], [doorX + 2, h + 28], [doorX - 2, h + 44]] },
      { w: 1.6, pts: [[-W, cz], [-9, cz], [-26, cz + 3], [-44, cz]] },
      { w: 1.6, pts: [[w + W, cz], [w + 9, cz], [w + 26, cz - 3], [w + 44, cz]] },
      { w: 1.6, pts: [[cx, -W], [cx, -7]] },
    );
    plan.basin = { x: doorX, z: h + 11 };
    const N = 5.1; // nearer, its top sits exactly on the wall's top edge and reads as a part of the wall
    const gap = 1.75;
    // A clipped hedge, open where a walk goes through.
    {
      const out = N;
      plan.hedges.push([-out, -out, cx - gap, -out], [cx + gap, -out, w + out, -out], [-out, h + out, doorX - gap, h + out], [doorX + gap, h + out, w + out, h + out]);
      plan.hedges.push([-out, -out, -out, cz - gap], [-out, cz + gap, -out, h + out], [w + out, -out, w + out, cz - gap], [w + out, cz + gap, w + out, h + out]);
    }
    // Beds and little trees outside it.
    const M = 6.4;
    for (const f of [-0.42, 0.42]) for (const side of ['north', 'south', 'west', 'east'] as const) {
      const [x, z] = at(side, f * 0.86, M);
      plan.props.push({ kind: 'posy', x, z, w: 2, d: 1, yaw: side === 'north' || side === 'south' ? 0 : Math.PI / 2 });
    }
    for (const [x, z, yaw] of [[doorX - 2.5, h + 7.6, Math.PI / 2], [doorX + 2.5, h + 7.6, -Math.PI / 2], [-6.9, cz - 1.7, 0], [w + 6.9, cz - 1.7, 0], [cx - 1.9, -6.9, Math.PI / 2], [-6.9, -6.9, 0.8], [w + 6.9, -6.9, -0.8], [-6.9, h + 6.9, 2.4], [w + 6.9, h + 6.9, -2.4]] as const) lamp(x, z, yaw);
    // Four grown trees at the corners of the garden.
    treeAt('oak', -6.4, -11.4, 1.9);
    treeAt('birch', w + 6.4, -11.4, 1.8);
    treeAt('birch', -10.4, h + 5.6, 1.8);
    treeAt('oak', w + 10.6, h + 5.8, 1.9);
    prop('bench', 'west', 0.32, 4.2, 2, 1, Math.PI / 2);
    prop('bench', 'east', -0.32, 4.2, 2, 1, -Math.PI / 2);
    plan.props.push({ kind: 'bench', x: doorX - 4.4, z: h + 11, w: 2, d: 1, yaw: Math.PI / 2 }, { kind: 'bench', x: doorX + 4.4, z: h + 11, w: 2, d: 1, yaw: -Math.PI / 2 });
    const wing = (side: Side, f: number, a: number, more: Partial<TownBuilding> = {}): void => home(side, f, a, 4, 'crimson', { floors: 2, extras: ['dormer'], ...more }, 8.4);
    wing('north', -0.55, 7);
    wing('north', 0, 5, { gable: true, floors: 2 });
    wing('north', 0.55, 7);
    for (const s of ['west', 'east'] as const) {
      wing(s, -0.55, 6);
      wing(s, 0.62, 6);
    }
    wing('south', -0.8, 6, { floors: 1, extras: [] });
    wing('south', 0.8, 6, { floors: 1, extras: [] });
    plan.festive = { x: doorX + 6.6, z: h + 12 };
    plan.snowman = { x: doorX + 3.8, z: h + 3.4 };
    // The town goes on behind the wings.
    const far = (x: number, z: number, side: Side, roof: string, more: Partial<TownBuilding>): void => void plan.homes.push({ typeId: 'town_h_4x4', col: Math.round(x - 2), row: Math.round(z - 2), w: 4, d: 4, floors: 1, front: FRONT[side], roof, name: `Yard far ${plan.homes.length}`, block: 'yard', ...more });
    far(-19, -10, 'west', 'rust', { floors: 2 });
    far(w + 19, -9, 'east', 'slate', { floors: 2, gable: true });
    far(cx + 9, -20, 'north', 'navy', { floors: 2 });
    far(doorX - 9, h + 21, 'south', 'rust', { shape: 'cottage' });
    far(-20, h + 8, 'west', 'red', { shape: 'cottage' });
  }
  woods(plan, w, h, o.theme === 'village' ? 11 : 14.5);
  return plan;
}

/** Copses behind the first row: groups of trees with open grass between them, never on a road, a field or a house. */
function woods(plan: YardPlan, w: number, h: number, from: number): void {
  const step = 3.7;
  const to = 27;
  for (let gz = -to; gz <= h + to; gz += step)
    for (let gx = -to; gx <= w + to; gx += step) {
      const [i, j] = [Math.round(gx / step) + 40, Math.round(gz / step) + 40];
      const [x, z] = [gx + (hash2(i, j, 5) - 0.5) * 1.7, gz + (hash2(j, i, 6) - 0.5) * 1.7];
      const out = outOf(x, z, w, h);
      if (out < from || out > to) continue;
      // Big soft patches: here a wood, there a meadow. Thicker toward the edge.
      const patch = Math.sin(x * 0.23 + 1.3) + Math.sin(z * 0.27 + x * 0.09) + (out - 20) * 0.03;
      if (patch < 0.75 + hash2(i, j, 7) * 0.7) continue;
      if (roadGap(plan.roads, x, z) < 1.9) continue;
      if (plan.homes.some((b) => x > b.col - 1.9 && x < b.col + b.w + 1.9 && z > b.row - 1.9 && z < b.row + b.d + 1.9)) continue;
      if (plan.fields.some((f) => Math.abs(x - f.x) < f.w / 2 + 1.2 && Math.abs(z - f.z) < f.d / 2 + 1.2)) continue;
      const pick = hash2(i, j, 8);
      plan.trees.push({ kind: pick < 0.4 ? 'pine' : pick < 0.72 ? 'oak' : pick < 0.88 ? 'birch' : 'apple', x, z, s: 1.7 + hash2(j, i, 9) * 0.5, far: true });
    }
}
