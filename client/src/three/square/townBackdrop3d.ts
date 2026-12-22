// TM6a NO PLATE (docs/PLAN-TOWN-CITY.md 2; owner 4 Dec: "the square should NOT sit on such a round plate"): the town is a PLACE, not a
// model on a disc. This builds what lies past the walls: ONE big ground that fades into haze at the far limits (the orthographic camera
// only ever sees ground, so there is never a rim or a void), and a cheap BACKDROP on the four sides: the roads run on out of the gates,
// rows of roofs along them, field strips with hedges, tree clumps; north = the castle's inner yard behind a second curtain wall.
// Everything is original code-built art, baked (squareBake.ts) into four side meshes that are culled on their own; no shadow casters.
// Owner 4 Dec: the near row outside the south and side walls is NORMAL-SIZE town houses (townOutskirts.ts); the small 16-triangle
// house() below is only the castle's halls now.
// A backdrop house is 16 triangles (a 5-face box, a 2-quad roof, 2 gable triangles); a far tree 10. No rules here: nothing is walked.
import * as THREE from 'three';
import { seasonLeaf } from './townSeason3d.ts';
import { facadeLook, type PaletteName, type TownExit } from '@pixel-hotel/shared';
import { box, cyl, hex } from '../kit.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { bakeParts, bakedGlow, bakedNorth, bakedSolid, freeTemplate, joinBaked } from './squareBake.ts';
import { buildLandscape, landBlocked, roadSeed, roadSway } from './townLandscape3d.ts';
import { houseFacade } from './townHouses3d.ts';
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

/** A backdrop house: a box body and a two-slope roof with closed gables (16 triangles). `turn` = the ridge runs along z. */
function house(p: THREE.Object3D, x: number, z: number, w: number, d: number, wallH: number, wall: THREE.Material, roof: THREE.Material, turn: boolean): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  if (turn) g.rotation.y = Math.PI / 2;
  box(g, w, wallH, d, wall, 0, 0, 0, 0);
  const rise = d * 0.42;
  const over = 0.14;
  const len = Math.hypot(d / 2 + over, rise * (1 + over / (d / 2)));
  for (const s of [-1, 1]) {
    const slab = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.24, len), roof);
    slab.rotation.x = -Math.PI / 2 + s * Math.atan2(rise, d / 2);
    slab.position.set(0, wallH + rise / 2 - 0.02, s * (d / 4 + over / 2));
    g.add(slab);
    const tri = new THREE.BufferGeometry();
    const a = [s * (w / 2), wallH, -d / 2];
    const b = [s * (w / 2), wallH, d / 2];
    const top = [s * (w / 2), wallH + rise, 0];
    tri.setAttribute('position', new THREE.Float32BufferAttribute(s === 1 ? [...a, ...top, ...b] : [...a, ...b, ...top], 3));
    tri.setAttribute('normal', new THREE.Float32BufferAttribute([s, 0, 0, s, 0, 0, s, 0, 0], 3));
    g.add(new THREE.Mesh(tri, wall));
  }
  p.add(g);
}

/** A far tree: a six-sided cone on a thin trunk (10 triangles) or, near the walls, a round low-poly crown. */
function tree(p: THREE.Object3D, x: number, z: number, s: number, leaf: THREE.Material, trunk: THREE.Material, round: boolean): void {
  if (round) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * s, 0.13 * s, 0.9 * s, 4, 1, true), trunk);
    stem.position.set(x, 0.45 * s, z);
    p.add(stem);
  }
  if (round) {
    for (const [dx, dy, dz, r] of [[0, 1.3, 0, 0.66]] as const) {
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 0), leaf);
      blob.position.set(x + dx * s, dy * s, z + dz * s);
      p.add(blob);
    }
    return;
  }
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.62 * s, 1.9 * s, 6, 1, true), leaf);
  cone.position.set(x, 1.55 * s, z);
  p.add(cone);
}

/** The look index of the first outskirt house (past the town's own houses: facadeLook then picks the variant from it). */
const OUTSKIRT_LOOK_INDEX = 200;
const CROPS: readonly PaletteName[] = ['lime', 'butter', 'green', 'tan', 'gold', 'forest', 'lime', 'sand'];
const SNOW_CROPS: readonly PaletteName[] = ['white', 'silver', 'white', 'cream'];
const LEAVES: readonly PaletteName[] = ['forest', 'pine', 'green'];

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
  // THE CASTLE (north, behind the town's wall): a stone yard, a second curtain wall with towers, long slate-roofed halls.
  const castle = side === 'north' ? { x0: -4, x1: w + 4, deep: 15 } : null;
  if (castle) {
    // DB-7 (tester 14 Dec B: "flat grey slabs behind the wall read as unfinished"): the inner yard is a LAWN with flagstone paths (the
    // middle path from the north gate to the keep gate, a cross path), the halls are warm stone with windows, doors and red-plum roofs,
    // the curtain wall has merlons, a gate and banners, a few round trees stand on the grass. Cheap: quads and plain boxes (no rounding).
    const mid = (castle.x0 + castle.x1) / 2;
    quad(castle.x0, -0.4, castle.x1, castle.deep, tint(snow ? 'white' : 'green', snow ? 0.1 : 0.18, snow), 0.004);
    // Darker grass along the walls and in two lawn beds, so the green is not one flat sheet.
    quad(castle.x0, castle.deep - 1.6, castle.x1, castle.deep, tint(snow ? 'silver' : 'forest', 0.2, snow), 0.005);
    for (const [ua, va, ub, vb] of [[mid - 15, 1.4, mid - 5, 5], [mid + 5, 1.4, mid + 15, 5]] as const) quad(ua, va, ub, vb, tint(snow ? 'silver' : 'lime', 0.22, snow), 0.005);
    // The paths: a sand bed, flagstones on the middle one.
    quad(mid - 1.6, -0.4, mid + 1.6, castle.deep, tint('sand', 0.3, snow), 0.006);
    quad(castle.x0 + 1, 6.2, castle.x1 - 1, 7.8, tint('sand', 0.3, snow), 0.006);
    for (let v = 0.2, n = 0; v < castle.deep - 0.8; v += 1.5, n++)
      for (const s of [-1, 1]) quad(mid + s * 0.1 + (s < 0 ? -1.3 : 0), v, mid + s * 0.1 + (s < 0 ? 0 : 1.3), v + 1.2, tint((n + (s > 0 ? 1 : 0)) % 2 ? 'cream' : 'silver', 0.18, snow), 0.008);
    const z = -1.3 - castle.deep;
    box(t, castle.x1 - castle.x0, 2.6, 0.9, tint('slate', 0.12, snow), mid, 0, z, 0);
    box(t, castle.x1 - castle.x0 + 0.2, 0.14, 1.1, tint('silver', 0.12, snow), mid, 2.6, z, 0);
    // Merlons along the top, the keep gate (dark arch + oak doors) at the end of the path, a banner either side of it.
    for (let x = castle.x0 + 1.2; x < castle.x1 - 1; x += 2.2) box(t, 1, 0.5, 0.9, tint('slate', 0.1, snow), x, 2.74, z, 0);
    box(t, 2.6, 2, 0.1, tint('ink', 0.1, snow), mid, 0, z + 0.46, 0);
    box(t, 2.2, 1.7, 0.06, tint('walnut', 0.1, snow), mid, 0, z + 0.52, 0);
    for (const s of [-1, 1]) box(t, 0.7, 1.4, 0.06, tint('crimson', 0.1, snow), mid + s * 2.4, 1.1, z + 0.5, 0);
    for (const x of [castle.x0, castle.x1]) box(t, 0.9, 2.2, castle.deep, tint('slate', 0.08, snow), x, 0, -1.3 - castle.deep / 2, 0);
    for (const x of [castle.x0, mid - 12, mid + 12, castle.x1]) {
      cyl(t, 1.25, 1.35, 3.8, tint('steel', 0.14, snow), x, 0, z, 8);
      cyl(t, 0, 1.5, 2.2, tint(snow ? 'white' : 'plum', 0.14, snow), x, 3.8, z, 8);
    }
    const halls: [number, number, number, number][] = [[6, 9, 7, 3], [15, 11, 5, 3], [w - 7, 9, 7, 3], [w - 16, 11, 5, 3], [3, 4, 4, 2.6], [w - 3, 4, 4, 2.6]];
    halls.forEach(([x, v, hw, hd], i) => {
      const hz = -1.3 - v;
      house(t, x, hz, hw, hd, 1.9, tint(i % 2 ? 'sand' : 'cream', 0.14, snow), tint(snow ? 'white' : i % 2 ? 'crimson' : 'plum', 0.12, snow), false);
      // The front (towards the town): an oak door in the middle, dark windows either side.
      const front = hz + hd / 2 + 0.03;
      box(t, 0.6, 1.05, 0.06, tint('walnut', 0.1, snow), x, 0, front, 0);
      const n = Math.max(1, Math.floor((hw / 2 - 0.6) / 1.3));
      for (let k = 1; k <= n; k++) for (const s of [-1, 1]) box(t, 0.42, 0.5, 0.06, tint('night', 0.1, snow), x + s * (0.4 + k * 1.3), 0.85, front, 0);
    });
    // A few round trees on the lawns (between the halls and the path).
    const leaf = tint(seasonLeaf('green'), 0.12, snow);
    const trunk = tint('walnut', 0.12, snow);
    for (const [u, v] of [[mid - 8, 3.2], [mid + 8, 3.2], [mid - 3.5, 12.4], [mid + 3.5, 12.4]] as const) tree(t, u, -1.3 - v, 1, leaf, trunk, true);
  }
  const inCastle = (u: number, v: number): boolean => !!castle && u > castle.x0 - 1.5 && u < castle.x1 + 1.5 && v < castle.deep + 1.6;
  // The roads run on out of the gates as swaying ribbons with cart tracks (townLandscape3d.ts).
  // OUTSKIRTS (owner 4 Dec): the miniature suburb roofs are gone; ONE row of normal-size town houses (townOutskirts.ts, the town's own
  // house builder) stands outside the south wall and the side walls, and a kitchen garden lies behind every other one.
  const mine = outskirts.filter((o) => o.side === side);
  mine.forEach((o, i) => {
    houseFacade(t, o.b, facadeLook(o.b, OUTSKIRT_LOOK_INDEX + i), snow);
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
    tree(t, p.x, p.z, s, tint(seasonLeaf(leaf), f, snow), tint('walnut', f, snow), round); // SQ6: the crown follows the season
  }
  return t;
}

/** How many parts a side is cut in along its length: each part is culled on its own (a side's one bounding sphere reached every window). */
export const BACKDROP_PARTS = 3;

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
    if (baked.glow) glows.push(baked.glow);
    const along = side === 'north' || side === 'south';
    const len = along ? w : h;
    const bins: THREE.BufferGeometry[][] = Array.from({ length: BACKDROP_PARTS }, () => []);
    for (const p of baked.solid) {
      const u = along ? p.cx : p.cz;
      bins[Math.max(0, Math.min(BACKDROP_PARTS - 1, Math.floor((u / len) * BACKDROP_PARTS)))]!.push(p.geo);
    }
    bins.forEach((list, i) => {
      const geo = joinBaked(list);
      if (!geo) return;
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
