// TM6a NO PLATE (docs/PLAN-TOWN-CITY.md 2; owner 4 Dec: "the square should NOT sit on such a round plate"): the town is a PLACE, not a
// model on a disc. This builds what lies past the walls: ONE big ground that fades into haze at the far limits (the orthographic camera
// only ever sees ground, so there is never a rim or a void), and a cheap BACKDROP on the four sides: the roads run on out of the gates,
// rows of roofs along them, field strips with hedges, tree clumps; north = the castle's inner yard behind a second curtain wall.
// Everything is original code-built art, baked (squareBake.ts) into four side meshes that are culled on their own; no shadow casters.
// Owner 4 Dec: the near row outside the south and side walls is NORMAL-SIZE town houses (townOutskirts.ts); 25 Dec: the castle's halls are
// that same house builder too. A far tree is about 30 triangles. No rules here: nothing is walked.
import * as THREE from 'three';
import { dropNorthBacks } from './northBacks.ts';
import { farTree } from '../nature/plants3d.ts';
import { seasonLeaf } from './townSeason3d.ts';
import { facadeLook, type PaletteName, type TownBuilding, type TownExit } from '@pixel-hotel/shared';
import { box, hex } from '../kit.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { bakeParts, bakedGlow, bakedNorth, bakedSolid, freeTemplate, joinBaked } from './squareBake.ts';
import { buildLandscape, landBlocked, roadSeed, roadSway } from './townLandscape3d.ts';
import { painted } from '../nature/paint3d.ts';
import { houseFacade } from './townHouses3d.ts';
import { boxFaces, plate, poly, tube } from './townPieces3d.ts';
import { OUTSKIRT_GAP, outskirtHouses, type OutskirtHouse } from './townOutskirts.ts';

/** How far the ground runs past the town's edge (cells): past the widest zoom's view from any spot the camera may look at. */
export const LAND_REACH = 62;
/** The backdrop is dense up to here, sparse to FAR, only fields and haze beyond (cells from the wall). */
export const BACKDROP_NEAR = 12;
export const BACKDROP_FAR = 30;

export type BackdropSide = 'north' | 'south' | 'west' | 'east';
export const BACKDROP_SIDES: readonly BackdropSide[] = ['north', 'south', 'west', 'east'];

/** The haze the land fades into (a pale sky tone; snow keeps it paler). */
const hazeOf = (snow: boolean): THREE.Color => new THREE.Color(hex(snow ? 'white' : 'silver')).lerp(new THREE.Color(hex('sky')), snow ? 0.12 : 0.3);
const meadowOf = (snow: boolean): THREE.Color => (snow ? new THREE.Color(hex('white')).lerp(new THREE.Color(hex('silver')), 0.25) : new THREE.Color(hex('green')).lerp(new THREE.Color(hex('lime')), 0.25));

/** How much haze lies over something `v` cells past the wall (0 near, most at the far limits). */
export function hazeAt(v: number): number {
  return Math.max(0, Math.min(0.85, (v - BACKDROP_NEAR) / (LAND_REACH - BACKDROP_NEAR - 8)));
}

const tints = new Map<string, THREE.MeshStandardMaterial>();
/** A palette colour under `f` haze (a cached material: the bake only reads its colour). */
function tint(name: PaletteName, f: number, snow: boolean): THREE.MeshStandardMaterial {
  const k = Math.round(f * 8);
  const key = `${name}:${k}:${snow ? 1 : 0}`;
  let m = tints.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex(name)).lerp(hazeOf(snow), k / 8), roughness: 0.9 });
    tints.set(key, m);
  }
  return m;
}

/** THE LAND: one flat geometry round the town (a ring of quads, the town's own ground covers the hole), meadow near the walls, haze far out. */
export function townLandGeometry(w: number, h: number, snow: boolean): THREE.BufferGeometry {
  const R = LAND_REACH;
  const xs = [-R, -BACKDROP_FAR, -BACKDROP_NEAR, 0, w, w + BACKDROP_NEAR, w + BACKDROP_FAR, w + R];
  const zs = [-R, -BACKDROP_FAR, -BACKDROP_NEAR, 0, h, h + BACKDROP_NEAR, h + BACKDROP_FAR, h + R];
  const meadow = meadowOf(snow);
  const haze = hazeOf(snow);
  const pos: number[] = [];
  const col: number[] = [];
  const nor: number[] = [];
  const c = new THREE.Color();
  const push = (x: number, z: number): void => {
    const v = Math.max(0, -x, x - w, -z, z - h);
    c.copy(meadow).lerp(haze, hazeAt(v));
    pos.push(x, 0, z);
    nor.push(0, 1, 0);
    col.push(c.r, c.g, c.b);
  };
  for (let i = 0; i + 1 < xs.length; i++)
    for (let k = 0; k + 1 < zs.length; k++) {
      if (i === 3 && k === 3) continue; // under the town's own ground
      const [x0, x1, z0, z1] = [xs[i]!, xs[i + 1]!, zs[k]!, zs[k + 1]!];
      push(x0, z0); push(x0, z1); push(x1, z1);
      push(x0, z0); push(x1, z1); push(x1, z0);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.translate(0, LAND_Y, 0);
  g.computeBoundingSphere();
  return g;
}
/** The land lies this far under the town's own ground (no z-fight where they overlap at the walls). */
export const LAND_Y = -0.02;

/** A flat quad lying on the ground (2 triangles), a hair above the land. */
function patch(p: THREE.Object3D, x0: number, z0: number, x1: number, z1: number, color: THREE.Material, y = 0.0): void {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0)).rotateX(-Math.PI / 2), color);
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  p.add(m);
}

/** A far tree of the leaf kit (24 to 36 triangles): a fir or, near the walls, a round crown. */
function tree(p: THREE.Object3D, x: number, z: number, s: number, leaf: THREE.MeshStandardMaterial, trunk: THREE.MeshStandardMaterial, round: boolean, snow: boolean): void {
  farTree(p, round ? 'round' : 'pine', x, z, s * 0.9, leaf.color, trunk.color, Math.abs(Math.round(x * 3 + z * 7)), snow);
}

/** The look index of the first outskirt house (past the town's own houses: facadeLook then picks the variant from it). */
const OUTSKIRT_LOOK_INDEX = 200;
const CROPS: readonly PaletteName[] = ['lime', 'butter', 'green', 'tan', 'gold', 'forest', 'lime', 'sand'];
const SNOW_CROPS: readonly PaletteName[] = ['white', 'silver', 'white', 'cream'];
const LEAVES: readonly PaletteName[] = ['forest', 'pine', 'green'];

/** The castle's inner yard on the ground (28 Dec audit: "a beige band and flat green"): a meadow, a trodden cart road with a ragged verge along the
 * keep, the bed of the flagged walk, kitchen-garden beds with cabbages in rows. */
function castleGround(t: THREE.Group, x0: number, x1: number, deep: number, mid: number, snow: boolean): void {
  const Z = (v: number): number => -1.3 - v;
  const own = (c: string): THREE.Material => { let m = groundMats.get(c); if (!m) groundMats.set(c, (m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }))); return m; };
  const [grass, verge, earth, soil] = (snow ? ['#cbd3e0', '#aab2c0', '#8f8580', '#d8dee8'] : ['#56965a', '#6d6a3f', '#a58560', '#6a4a35']).map(own) as [THREE.Material, THREE.Material, THREE.Material, THREE.Material];
  painted(poly(t, grass, [[x0, 0.004, Z(-0.4)], [x1, 0.004, Z(-0.4)], [x1, 0.004, Z(deep)], [x0, 0.004, Z(deep)]], [0, 1, 0]), snow ? 'snow' : 'grass');
  // A ribbon with a ragged rim: `line` = its middle, half its width.
  const ribbon = (m: THREE.Material, y: number, half: number, wob: number, seed: number, n: number, at: (k: number, side: number) => readonly [number, number, number]): void => {
    const rim = (k: number, s: number): readonly [number, number, number] => at(k / n, s * (half + (hash2(k, seed, s + 3) - 0.5) * wob));
    for (let k = 0; k < n; k++) painted(poly(t, m, [rim(k, -1), rim(k + 1, -1), rim(k + 1, 1), rim(k, 1)].map(([x, , z]) => [x, y, z] as const), [0, 1, 0]), 'earth');
  };
  // The cart road swings in front of the keep, over the paved yard behind the gate; the walk runs on from the keep's back door to the far gate.
  const road = (f: number, s: number): readonly [number, number, number] => {
    const x = x0 + 0.6 + f * (x1 - x0 - 1.2);
    const t = Math.min(1, Math.max(0, (Math.abs(x - mid) - 6.6) / 6));
    return [x, 0, Z(1.6 + 5.4 * t * t * (3 - 2 * t) + Math.sin(f * 21) * 0.22) - s];
  };
  const walk = (f: number, s: number): readonly [number, number, number] => [mid + s, 0, Z(8.4 + f * (deep - 8.6))];
  const flags = snow ? own('#b9bfcb') : own('#8f8f97');
  const rim = Array.from({ length: 16 }, (_v, i) => [mid + 7.6 * Math.sign(Math.cos((i * Math.PI) / 8)) * Math.abs(Math.cos((i * Math.PI) / 8)) ** 0.4 + (hash2(i, 5, 31) - 0.5) * 0.3, 0.026, Z(1.7 - 1.65 * Math.sign(Math.sin((i * Math.PI) / 8)) * Math.abs(Math.sin((i * Math.PI) / 8)) ** 0.4)] as const);
  for (let i = 0; i < 16; i++) painted(poly(t, flags, [[mid, 0.026, Z(1.7)], rim[i]!, rim[(i + 1) % 16]!], [0, 1, 0]), 'stone');
  // Under the gate: no grass between the towers' feet and the square's paving.
  painted(poly(t, flags, [[mid - 1.6, 0.012, 0.04], [mid + 1.6, 0.012, 0.04], [mid + 1.6, 0.012, Z(0.2)], [mid - 1.6, 0.012, Z(0.2)]], [0, 1, 0]), 'stone');
  // West it ends at the back of the Grand Hotel (its house reaches 4.4 into the yard, hotelModel3d.ts), east it swings onto the paved yard.
  const west = (f: number, s: number): readonly [number, number, number] => [x0 + 0.6 + f * (mid - 7.4 - x0), 0, Z(4.9 + Math.sin(f * 11) * 0.22 + (1 - f) * 1.4) - s];
  const east = (f: number, s: number): readonly [number, number, number] => road(0.5 + f * 0.5, s);
  for (const side of [west, east]) {
    ribbon(verge, 0.01, 1.12, 0.55, 1, 11, side);
    ribbon(earth, 0.016, 0.82, 0.3, 3, 11, side);
  }
  ribbon(earth, 0.02, 1.6, 0.26, 4, 4, walk);
  // The kitchen garden: earth beds either side of the walk, a row of heads on each; a bed lies fallow here and there.
  const heads: PaletteName[] = snow ? ['white', 'silver', 'white'] : ['green', 'lime', 'plum'];
  for (const s of [-1, 1]) for (let b = 0; b < 2; b++) {
    const bx = mid + s * (13 + b * 2.7);
    painted(poly(t, soil, [[bx - 1.1, 0.05, Z(2.3)], [bx + 1.1, 0.05, Z(2.3)], [bx + 1.05, 0.05, Z(4.9)], [bx - 1.05, 0.05, Z(4.9)]], [0, 1, 0]), snow ? 'snow' : 'earth');
    for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) {
      if (hash2(k, r + b * 2, s + 9) > 0.86) continue;
      const q = 0.2 + hash2(r, k + b * 4, s + 12) * 0.08;
      // A low head of three faces.
      const [cx, cz] = [bx - 0.52 + r * 1.04, Z(2.75 + k * 0.86)];
      const at = (i: number): readonly [number, number, number] => [cx + Math.sin(i * 2.094 + k) * q, 0.05, cz + Math.cos(i * 2.094 + k) * q];
      for (let i = 0; i < 3; i++) painted(poly(t, tint(heads[b]!, i % 2 ? 0.2 : 0.06, snow), [at(i), at(i + 1), [cx, 0.05 + q * 1.1, cz]], [Math.sin(i * 2.094 + k + 1.05), 1, Math.cos(i * 2.094 + k + 1.05)]), 'leaves');
    }
  }
}
const groundMats = new Map<string, THREE.Material>();

/** One side's backdrop as a template group (world units = cells). `u` runs along the wall, `v` away from it. */
function sideTemplate(side: BackdropSide, w: number, h: number, exits: readonly TownExit[], snow: boolean, extra: THREE.Group, outskirts: readonly OutskirtHouse[]): THREE.Group {
  const t = new THREE.Group();
  const salt = BACKDROP_SIDES.indexOf(side) * 17 + 3;
  const along = side === 'north' || side === 'south';
  // North and south take the corners too; west and east only the town's own length.
  const u0 = along ? -LAND_REACH + 14 : 0;
  const u1 = along ? w + LAND_REACH - 14 : h;
  const at = (u: number, v: number): { x: number; z: number } =>
    side === 'south' ? { x: u, z: h + 0.9 + v } : side === 'north' ? { x: u, z: -1.3 - v } : side === 'west' ? { x: -0.9 - v, z: u } : { x: w + 0.9 + v, z: u };
  const dir = side === 'south' ? 'down' : side === 'north' ? 'up' : side === 'west' ? 'left' : 'right';
  const roadExits = exits.filter((e) => e.dir === dir && side !== 'north');
  const roads = roadExits.map((e) => (along ? e.col : e.row));
  // The roads sway past the roofs (townLandscape3d.ts roadSway), so a road's line depends on how far out (v) the thing stands.
  const nearRoad = (u: number, v = 0): number => roadExits.reduce((a, e) => Math.min(a, Math.abs(u - ((along ? e.col : e.row) + roadSway(v, roadSeed(e))))), 99);
  const blocked = (u: number, v: number, m = 0): boolean => {
    const p = at(u, v);
    return landBlocked(p.x, p.z, w, h, exits, m);
  };
  const quad = (ua: number, va: number, ub: number, vb: number, m: THREE.Material, y = 0): void => {
    const a = at(ua, va);
    const b = at(ub, vb);
    patch(t, Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z), m, y);
  };
  const quad2 = (g: THREE.Group, ua: number, va: number, ub: number, vb: number, m: THREE.Material, y: number): void => {
    const a = at(ua, va);
    const b = at(ub, vb);
    patch(g, Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z), m, y);
  };
  // THE CASTLE (north, behind the town's wall): a stone yard, the gate of the second wall, long slate-roofed halls.
  const castle = side === 'north' ? { x0: -4, x1: w + 4, deep: 15 } : null;
  if (castle) {
    // DB-7 (tester 14 Dec B: "flat grey slabs behind the wall read as unfinished"): the inner yard is a LAWN with flagstone paths (the
    // middle path from the north gate to the keep gate, a cross path), the halls are warm stone with windows, doors and red-plum roofs,
    // the curtain wall has merlons, a gate and banners, a few round trees stand on the grass. Cheap: quads and plain boxes (no rounding).
    const mid = (castle.x0 + castle.x1) / 2;
    castleGround(t, castle.x0, castle.x1, castle.deep, mid, snow);
    for (let v = 8.9, n = 0; v < castle.deep - 0.8; v += 1.5, n++)
      for (const s of [-1, 1]) {
        // Worn flagstones: none of them quite square or in line.
        const [x, f] = [mid + s * 0.75 + (hash2(n, s, 5) - 0.5) * 0.16, -1.3 - v - 0.62];
        const [a, b] = [0.6 + hash2(n, s, 6) * 0.08, 0.56 + hash2(s, n, 7) * 0.08];
        const c = (i: number, k: number): number => k * (1 - hash2(n * 4 + i, s, 8) * 0.18);
        painted(poly(t, tint((n + (s > 0 ? 1 : 0)) % 2 ? 'steel' : 'silver', 0.18, snow), [[x - c(0, a), 0.03, f - c(1, b)], [x + c(2, a), 0.03, f - c(3, b)], [x + c(1, a), 0.03, f + c(2, b)], [x - c(3, a), 0.03, f + c(0, b)]], [0, 1, 0]), 'stone');
      }
    const z = -1.3 - castle.deep;
    // The wall itself and its round towers belong to the castle's file (castleModel3d.ts); here its gate at the end of the path, a banner either side.
    plate(t, 2.6, 2, tint('ink', 0.1, snow), mid, 0, z + 0.46);
    painted(plate(t, 2.2, 1.7, tint('walnut', 0.1, snow), mid, 0, z + 0.52), 'planks');
    for (const s of [-1, 1]) plate(t, 0.7, 1.4, tint('crimson', 0.1, snow), mid + s * 2.4, 1.1, z + 0.5);
    for (const x of [castle.x0, castle.x1]) painted(boxFaces(t, 0.9, 2.2, castle.deep, tint('steel', 0.08, snow), x, 0, -1.3 - castle.deep / 2, [0, 1, 2]), 'stone');
    // The halls are the town's own houses (timber frame, roof edge, snow cap), 25 Dec: they stood there as bare boxes with a door.
    const halls: [number, number, number, number][] = [[6, 9, 7, 3], [15, 11, 5, 3], [w - 7, 9, 7, 3], [w - 16, 11, 5, 3], [3, 4, 4, 3], [w - 3, 4, 4, 3]];
    halls.forEach(([x, v, hw, hd], i) => {
      const b: TownBuilding = {
        typeId: `town_h_${hw}x${hd}`, col: Math.round(x - hw / 2), row: Math.round(-1.3 - v - hd / 2), w: hw, d: hd, floors: 1, front: 'down',
        roof: i % 2 ? 'crimson' : 'slate', name: `Castle hall ${i}`, block: 'castle_yard',
      };
      houseFacade(t, b, facadeLook(b, OUTSKIRT_LOOK_INDEX + i), snow, true);
    });
    // A few round trees on the lawns (between the halls and the path).
    const leaf = tint(seasonLeaf('green'), 0.12, snow);
    const trunk = tint('walnut', 0.12, snow);
    for (const [u, v] of [[mid - 8.8, 5.8], [mid + 9.6, 5.8], [mid - 3.5, 12.4], [mid + 3.5, 12.4]] as const) tree(t, u, -1.3 - v, 1, leaf, trunk, true, snow);
  }
  const inCastle = (u: number, v: number): boolean => !!castle && u > castle.x0 - 1.5 && u < castle.x1 + 1.5 && v < castle.deep + 1.6;
  // The roads run on out of the gates as swaying ribbons with cart tracks (townLandscape3d.ts).
  // OUTSKIRTS (owner 4 Dec): the miniature suburb roofs are gone; ONE row of normal-size town houses (townOutskirts.ts, the town's own
  // house builder) stands outside the south wall and the side walls, and a kitchen garden lies behind every other one.
  const mine = outskirts.filter((o) => o.side === side);
  mine.forEach((o, i) => {
    houseFacade(t, o.b, facadeLook(o.b, OUTSKIRT_LOOK_INDEX + i), snow, true);
    if (snow || hash2(i, 3, salt + 20) < 0.5) return;
    const gu = (along ? o.b.col : o.b.row) + (along ? o.b.w : o.b.d) / 2;
    const gv = OUTSKIRT_GAP + (along ? o.b.d : o.b.w) + 1.2;
    if (nearRoad(gu, gv) > 3 && !blocked(gu, gv, 1)) {
      quad(gu - 1.2, gv - 0.6, gu + 1.2, gv + 0.6, tint('oak', 0, snow), 0.005);
      quad(gu - 1.0, gv - 0.35, gu + 1.0, gv + 0.35, tint(i % 2 ? 'lime' : 'forest', 0, snow), 0.007);
    }
  });
  /** True when (u, v) lies on an outskirt house of this side (plus a margin): trees keep off the roofs. */
  const onHouse = (u: number, v: number, m: number): boolean => {
    const p = at(u, v);
    return mine.some((o) => p.x > o.b.col - m && p.x < o.b.col + o.b.w + m && p.z > o.b.row - m && p.z < o.b.row + o.b.d + m);
  };
  // The meadow is not one flat green: darker and paler patches of grass between the roofs and the fields.
  for (let i = 0; i < (along ? 20 : 12); i++) {
    const u = u0 + hash2(i, 7, salt + 21) * (u1 - u0);
    const v = 0.6 + hash2(i, 8, salt + 22) * 26;
    if (nearRoad(u, v) < 3 || inCastle(u, v) || inCastle(u + 4, v + 3) || blocked(u + 1, v + 1, 2)) continue;
    const pw = 2.4 + hash2(i, 9, salt + 23) * 3.2;
    const pd = 1.6 + hash2(i, 10, salt + 24) * 2.2;
    quad(u, v, u + pw, v + pd, tint(snow ? (i % 2 ? 'silver' : 'white') : i % 3 === 0 ? 'lime' : i % 3 === 1 ? 'green' : 'forest', hazeAt(v) * 0.9 + (snow ? 0.3 : i % 3 === 0 ? 0.2 : i % 3 === 1 ? 0.04 : 0.42), snow), 0.002);
  }
  // Fields: strips of crops past the roofs, a hedge along one edge of every other strip.
  for (let v = 13.5; v < LAND_REACH - 12; v += 7.5) {
    for (let u = u0; u < u1; u += 9.5) {
      const k = Math.round(v * 2);
      const i = Math.round(u * 2);
      if (inCastle(u + 4, v) || hash2(i, k, salt + 7) < 0.22) continue;
      const fw = 6.2 + hash2(i, k, salt + 8) * 2.6;
      const fd = 4.6 + hash2(k, i, salt + 9) * 2.2;
      if (nearRoad(u + fw / 2, v + fd / 2) < fw / 2 + 1.4 || blocked(u, v, 1) || blocked(u + fw, v + fd, 1) || blocked(u + fw / 2, v + fd / 2, 1) || blocked(u, v + fd, 1) || blocked(u + fw, v, 1)) continue;
      const f = hazeAt(v + fd / 2);
      const crops = snow ? SNOW_CROPS : CROPS;
      quad(u, v, u + fw, v + fd, tint(crops[Math.floor(hash2(i, k, salt + 10) * crops.length)]!, f * 0.9 + 0.12, snow), 0.004);
      if (v < BACKDROP_FAR && hash2(k, i, salt + 11) > 0.45) {
        const a = at(u + fw / 2, v - 0.35);
        box(t, along ? fw : 0.5, 0.5, along ? 0.5 : fw, tint(snow ? 'silver' : 'forest', f + 0.08, snow), a.x, 0, a.z, 0);
      } else if (v < 24 && !snow) {
        // A rail fence along the far edge of the plot: a thin rail on two posts (extra: baked with the landscape, not counted in the side).
        const a = at(u + fw / 2, v + fd + 0.2);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(along ? fw : 0.07, 0.07, along ? 0.07 : fw), tint('oak', f, snow));
        rail.position.set(a.x, 0.36, a.z);
        extra.add(rail);
        for (const e of [u, u + fw]) {
          const q = at(e, v + fd + 0.2);
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.5, 0.09), tint('walnut', f, snow));
          post.position.set(q.x, 0.25, q.z);
          extra.add(post);
        }
      }
      // FURROWS: dark ploughed lines along the plot (flat strips; extra).
      if (v < 22 && !snow) {
        const dark = tint(i % 2 ? 'oak' : 'walnut', f * 0.7 + 0.1, snow);
        for (let n = 1; n <= 2; n++) {
          const o = (fd * n) / 3;
          quad2(extra, u + 0.3, v + o, u + fw - 0.3, v + o + 0.16, dark, 0.006);
        }
      }
    }
  }
  // Trees: round ones between the near roofs, tall pines in clumps and lines farther out.
  for (let i = 0; i < (along ? 22 : 12); i++) {
    const u = u0 + hash2(i, 1, salt + 12) * (u1 - u0);
    const far = hash2(i, 2, salt + 13);
    const v = far < 0.45 ? 1.2 + hash2(i, 3, salt + 14) * 10 : 12 + hash2(i, 4, salt + 15) * 24;
    if (nearRoad(u, v) < 1.9 || inCastle(u, v) || blocked(u, v, 0.8) || onHouse(u, v, 1.2)) continue;
    const p = at(u, v);
    const f = hazeAt(v) + 0.05;
    const s = 0.85 + hash2(i, 5, salt + 16) * 0.6;
    const round = v < BACKDROP_NEAR && i % 3 !== 0;
    const leaf: PaletteName = snow && i % 3 === 0 ? 'white' : round ? (i % 2 ? 'green' : 'lime') : LEAVES[i % LEAVES.length]!;
    tree(t, p.x, p.z, s, tint(seasonLeaf(leaf), f, snow), tint('walnut', f, snow), round, snow); // SQ6: the crown follows the season
  }
  return t;
}

/** How many parts a side is cut in along its length: each part is culled on its own (a side's one bounding sphere reached every window). */
export const BACKDROP_PARTS = 3;
/** The lit windows of the castle's inner yard (their own mesh: out of sight with the yard). */
export const BACK_NORTH_LIGHTS = 'town-castle-yard-lights';

/** The four side backdrops, each baked into BACKDROP_PARTS meshes along its length (no shadows cast; each culled on its own).
 *  CS-1 OUTER RING (outerRing3d.ts): `northOnly` = only the castle's inner yard (north); the ring replaces the other sides, their outskirt
 *  houses and the landscape. */
export function buildTownBackdrop(w: number, h: number, exits: readonly TownExit[], snow: boolean, northOnly = false): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  const scape = new THREE.Group();
  const outskirts = northOnly ? [] : outskirtHouses(w, h, exits);
  // TOWN 10 DEC (tester L5): the outskirt houses' window glass was dropped at the bake, so they stood dark at night. It is ONE glow mesh
  // now (bakedGlow: the town grade dims it by day and lights it with the dark, like the houses inside the walls).
  const glows: THREE.BufferGeometry[] = [];
  for (const side of BACKDROP_SIDES) {
    if (northOnly && side !== 'north') continue;
    const extra = new THREE.Group();
    const t = sideTemplate(side, w, h, exits, snow, extra, outskirts);
    scape.add(extra);
    const baked = bakeParts(t);
    freeTemplate(t);
    if (baked.glow && side === 'north') {
      // Play test 28 Dec: the castle's inner yard sinks while you look from behind it, its lit window stayed as a loose orange square in the
      // snow: the north's lights are a mesh apart, so the square puts them out with the yard (squareWorld3d.ts).
      const m = new THREE.Mesh(baked.glow, bakedGlow);
      baked.glow.computeBoundingSphere();
      m.name = BACK_NORTH_LIGHTS;
      out.push(m);
    } else if (baked.glow) glows.push(baked.glow);
    const along = side === 'north' || side === 'south';
    const len = along ? w : h;
    const bins: THREE.BufferGeometry[][] = Array.from({ length: BACKDROP_PARTS }, () => []);
    for (const p of baked.solid) {
      const u = along ? p.cx : p.cz;
      bins[Math.max(0, Math.min(BACKDROP_PARTS - 1, Math.floor((u / len) * BACKDROP_PARTS)))]!.push(p.geo);
    }
    bins.forEach((list, i) => {
      const all = joinBaked(list);
      if (!all) return;
      const geo = side === 'north' ? dropNorthBacks(all) : all;
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, bakedNorth);
      m.name = `town-back-${side}-${i}`;
      m.castShadow = false;
      m.receiveShadow = true;
      out.push(m);
    });
  }
  const glowGeo = joinBaked(glows);
  if (glowGeo) {
    glowGeo.computeBoundingSphere();
    const m = new THREE.Mesh(glowGeo, bakedGlow);
    m.name = 'town-back-glow';
    m.castShadow = false;
    m.receiveShadow = false;
    out.push(m);
  }
  // THE LANDSCAPE (townLandscape3d.ts) and the plots' furrows and fences: ONE template, baked into SCAPE_BINS meshes by where the part lies
  // (north / south / the two sides), each culled on its own, no shadows. They are not part of the sides above (the side caps stay as they were).
  if (!northOnly) buildLandscape(scape, w, h, exits, { tint, hazeAt, snow });
  const baked = bakeParts(scape);
  freeTemplate(scape);
  baked.glow?.dispose();
  const bins: THREE.BufferGeometry[][] = [[], [], [], []];
  for (const p of baked.solid) {
    const dx = (p.cx - w / 2) / w;
    const dz = (p.cz - h / 2) / h;
    bins[Math.abs(dz) > Math.abs(dx) ? (dz < 0 ? 0 : 1) : dx < 0 ? 2 : 3]!.push(p.geo);
  }
  const names = ['north', 'south', 'west', 'east'];
  bins.forEach((list, i) => {
    const geo = joinBaked(list);
    if (!geo) return;
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, bakedSolid);
    m.name = `town-scape-${names[i]}`;
    m.castShadow = false;
    m.receiveShadow = true;
    out.push(m);
  });
  return out;
}
