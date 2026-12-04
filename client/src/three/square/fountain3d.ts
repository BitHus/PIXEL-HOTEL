// SQ1 PLAZA DRESS (docs/PLAN-SQUARE-POLISH.md SQ1): THE FOUNTAIN, the middle of the town. A WIDE two-tier fountain on its 6 x 6 data
// footprint (stalls.json square_fountain; every size here comes from that rect, so the L2e district move only moves data): a low round
// plinth, the wide basin whose broad pale RIM is a seat (8 seats in the shared seat rule: the four square_rim pieces of the data, seats on
// the ring 2.2 to 2.95 from the middle, facing out), a fluted column carrying the big bowl, a small top bowl, and on it the lighter bronze
// brewer (fountainStatue3d.ts). Clipped bushes with blooms fill the footprint's four corners. All the open water (basin, bowls, falls, the
// four arcing jets, the sparkle ring, the coin glints) is the town's ONE water mesh (townWater3d.ts); in a snowy festival the water is
// baked ice here instead. Built from open tubes, flat rings and plates (no hidden caps): about 1k triangles with the statue, baked with
// the town (squareBake.ts): no draw call of its own. Original code-built art. No rules here.
import * as THREE from 'three';
import { BUILD_CELL, footprintRect, type CellRect, type FurnitureItem, type FurnitureType, type PaletteName } from '@pixel-hotel/shared';
import { YAW } from '../core/facing.ts';
import { box, cyl, mat } from '../kit.ts';
import { fountainStatue } from './fountainStatue3d.ts';
import { cone, plate, shell, tube } from './townPieces3d.ts';
import { FOUNTAIN_WATER } from './townWater3d.ts';

/** The rim: its inner and outer radius and its top (the seat height: a sitting doll's seat, guestPose's chairs are 0.48 to 0.52). */
export const FOUNTAIN_RIM = { inner: 2.2, outer: 2.82, top: 0.46, plinth: 2.95 } as const;

/** A flat ring (r0 to r1) lying at height y, `sides` segments (2 triangles each). */
function ring(p: THREE.Object3D, r0: number, r1: number, sides: number, tone: PaletteName, x: number, y: number, z: number): void {
  const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, sides, 1, Math.PI / sides).rotateX(-Math.PI / 2), mat(tone));
  m.position.set(x, y, z);
  m.receiveShadow = true;
  p.add(m);
}

/** A flat disc lying at height y. */
function flat(p: THREE.Object3D, r: number, sides: number, tone: PaletteName, x: number, y: number, z: number): void {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, sides).rotateX(-Math.PI / 2), mat(tone));
  m.position.set(x, y, z);
  p.add(m);
}

const BLOOMS: readonly PaletteName[] = ['rose', 'butter', 'white', 'orchid', 'red', 'orange'];

/** The seat height of a plaza bench (its plank's top), for the doll's sit (fountainSeats3d.ts). */
export const PLAZA_BENCH_SEAT_Y = 0.46;

/** SQ1: a PLAZA BENCH (a square_bench piece of the data: 2 seats in the shared seat rule, sat on through the square's tap): an oak plank on
 * two stone feet with a two-plank back on iron uprights, turned so the sitter looks the way the piece faces (at the water). Baked with the
 * town: about 70 triangles, where a registered room-view bench was 624 and 2 more draw calls. */
export function plazaBench(p: THREE.Object3D, item: FurnitureItem, type: FurnitureType, snow = false): void {
  const fp = footprintRect(item, type);
  const g = new THREE.Group();
  g.position.set((fp.x + fp.w / 2) / BUILD_CELL, 0, (fp.y + fp.h / 2) / BUILD_CELL);
  g.rotation.y = YAW[item.facing];
  const L = type.w / BUILD_CELL - 0.2;
  box(g, L, 0.08, 0.44, snow ? 'white' : 'oak', 0, PLAZA_BENCH_SEAT_Y - 0.08, 0.03, 0);
  for (const s of [-1, 1]) {
    shell(g, 0.14, PLAZA_BENCH_SEAT_Y - 0.08, 0.4, 'steel', s * (L / 2 - 0.16), 0, 0.03);
    tube(g, 0.03, 0.03, 0.5, 'dusk', s * (L / 2 - 0.16), PLAZA_BENCH_SEAT_Y, -0.17, 4);
  }
  box(g, L, 0.16, 0.05, 'oak', 0, PLAZA_BENCH_SEAT_Y + 0.14, -0.19, 0);
  box(g, L, 0.14, 0.05, snow ? 'white' : 'tan', 0, PLAZA_BENCH_SEAT_Y + 0.36, -0.19, 0);
  p.add(g);
}

/** Builds the fountain on its footprint `f` (cells). `snow` = Midwinter: ice discs and icicles instead of open water. */
export function buildFountain(p: THREE.Object3D, f: CellRect, snow = false): void {
  const x = f.c + f.w / 2;
  const z = f.r + f.h / 2;
  const s = Math.min(f.w, f.h) / 6; // the art is drawn for 6 x 6; a different footprint scales it
  const R = FOUNTAIN_RIM;
  const W = FOUNTAIN_WATER;
  // The plinth: one low round step of pale stone round the basin.
  cyl(p, R.plinth * s, (R.plinth + 0.04) * s, 0.1, 'silver', x, 0, z, 12);
  // The basin wall (an open tube: its top is the rim, its foot the plinth), then the broad pale RIM you sit on, and its inner face.
  tube(p, R.outer * s, (R.outer + 0.03) * s, R.top - 0.1, 'steel', x, 0.1, z, 12);
  ring(p, R.inner * s, R.outer * s, 12, 'white', x, R.top, z);
  ring(p, (R.outer - 0.1) * s, R.outer * s, 12, 'silver', x, R.top + 0.004, z); // the worn outer edge (a second value: the rim reads round)
  tube(p, R.inner * s, R.inner * s, R.top - W.basinY + 0.08, 'slate', x, W.basinY - 0.08, z, 12);
  // The basin floor under the water: dark, with the pale ring where the falls land (the water mesh sparkles over it).
  flat(p, R.inner * s, 12, snow ? 'silver' : 'navy', x, W.basinY - 0.06, z);
  if (snow) flat(p, R.inner * s - 0.05, 12, 'white', x, W.basinY - 0.01, z);
  // The fluted column and the BIG BOWL (its stone lip shows round the water disc), then a slim stem and the small TOP BOWL.
  cyl(p, 0.36, 0.5, W.bowlY - 0.3 - W.basinY + 0.06, 'steel', x, W.basinY - 0.06, z, 8);
  cyl(p, (W.bowlR + 0.16) * s, 0.42, 0.34, 'silver', x, W.bowlY - 0.33, z, 10);
  flat(p, W.bowlR * s, 10, snow ? 'white' : 'navy', x, W.bowlY - 0.02, z);
  cyl(p, 0.16, 0.24, W.topY - W.bowlY - 0.2, 'steel', x, W.bowlY - 0.02, z, 6);
  cyl(p, W.topR + 0.12, 0.24, 0.24, 'silver', x, W.topY - 0.24, z, 8);
  flat(p, W.topR, 8, snow ? 'white' : 'navy', x, W.topY - 0.02, z);
  // Midwinter: icicles hang from both bowls' lips (open water falls in the water mesh instead).
  if (snow) {
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      cone(p, 0.05, 0.45, 'white', x + Math.sin(a) * W.fallR * s, W.bowlY - 0.8, z + Math.cos(a) * W.fallR * s, 4).rotation.x = Math.PI;
      cone(p, 0.04, 0.3, 'white', x + Math.cos(a) * W.topFallR, W.topY - 0.55, z + Math.sin(a) * W.topFallR, 4).rotation.x = Math.PI;
    }
  }
  // THE STATUE on a short drum in the top bowl (lighter bronze, fountainStatue3d.ts), turned to the first view.
  cyl(p, 0.26, 0.3, 0.14, 'steel', x, W.topY - 0.02, z, 6);
  fountainStatue(p, x, W.topY + 0.12, z, Math.PI / 4, 0.86);
  // The footprint's corners (outside the round plinth): a clipped bush each with a few blooms on top (plates: 2 triangles a bloom).
  for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
    const cx = x + dx * (f.w / 2 - 0.42);
    const cz = z + dz * (f.h / 2 - 0.42);
    cyl(p, 0.3, 0.36, 0.42, snow ? 'white' : 'green', cx, 0, cz, 6);
    cone(p, 0.31, 0.16, snow ? 'white' : 'forest', cx, 0.42, cz, 6);
    if (snow) continue;
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + dx + dz * 0.5;
      plate(p, 0.13, 0.13, BLOOMS[(k + (dx > 0 ? 0 : 2) + (dz > 0 ? 1 : 0)) % BLOOMS.length]!, cx + Math.cos(a) * 0.18, 0.47 + (k % 2) * 0.05, cz + Math.sin(a) * 0.18, 'y');
    }
  }
  // Two pigeons on the rim, between the seats (a body, a head; baked with the town).
  const birds: readonly [number, number][] = [[0.62, 2.4], [3.9, -0.9]];
  birds.forEach(([a, yaw], i) => {
    const g = new THREE.Group();
    const r = ((R.inner + R.outer) / 2) * s;
    g.position.set(x + Math.sin(a) * r, R.top, z + Math.cos(a) * r);
    g.rotation.y = yaw;
    p.add(g);
    box(g, 0.13, 0.11, 0.2, i % 2 ? 'silver' : 'steel', 0, 0, 0, 0);
    box(g, 0.09, 0.09, 0.09, i % 2 ? 'steel' : 'slate', 0, 0.1, 0.1, 0);
  });
}
