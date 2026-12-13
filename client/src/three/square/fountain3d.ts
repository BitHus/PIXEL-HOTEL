// SQ1 PLAZA DRESS (docs/PLAN-SQUARE-POLISH.md SQ1): THE FOUNTAIN, the middle of the town. A WIDE two-tier fountain on its 6 x 6 data
// footprint (stalls.json square_fountain; every size here comes from that rect, so the L2e district move only moves data): a low round
// plinth, the wide basin whose broad pale RIM is a seat (8 seats in the shared seat rule: the four square_rim pieces of the data, seats on
// the ring 2.2 to 2.95 from the middle, facing out), a fluted column carrying the big bowl, a small top bowl, and on it the lighter bronze
// brewer (fountainStatue3d.ts). Clipped bushes with blooms fill the footprint's four corners. All the open water (basin, bowls, falls, the
// four arcing jets, the sparkle rings, the coin glints) is the town's ONE water mesh (townWater3d.ts); in a snowy festival the water is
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

/** A flat disc lying at height y (start -PI/2 puts its corners on a lathe's). */
function flat(p: THREE.Object3D, r: number, sides: number, tone: PaletteName, x: number, y: number, z: number, start = 0): void {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, sides, start).rotateX(-Math.PI / 2), mat(tone));
  m.position.set(x, y, z);
  p.add(m);
}

/** A lathe piece (profile [r, y] bottom to top, so its faces point out and up), flat-faceted like the rest of the low-poly town. */
function lathe(p: THREE.Object3D, pts: readonly [number, number][], sides: number, tone: PaletteName, x: number, y: number, z: number): void {
  const g = new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), sides).toNonIndexed();
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat(tone));
  m.position.set(x, y, z);
  m.receiveShadow = true;
  p.add(m);
}

/** SQ 13 DEC: an OPEN stone bowl whose water line is at y: the outer wall flares from the foot (radius `foot`, `drop` below) to the lip
 * (`outer`), a pale lip ring down to `inner` and a dark floor `depth` under the water (a shallow bowl: no inner wall needed). One
 * continuous profile (the pieces share the lathe's corners, so their edges meet). Snow: an ice disc at the water line instead. */
function bowl(p: THREE.Object3D, outer: number, inner: number, foot: number, drop: number, depth: number, sides: number, x: number, y: number, z: number, snow: boolean): void {
  const lipY = 0.02;
  lathe(p, [[foot, -drop], [outer, lipY]], sides, 'silver', x, y, z);
  lathe(p, [[outer, lipY], [inner, lipY]], sides, 'white', x, y, z);
  flat(p, inner, sides, snow ? 'cyan' : 'navy', x, y - (snow ? 0.01 : depth), z, -Math.PI / 2);
  // MIDWINTER 13 DEC: the ice is pale blue (a white disc made the whole fountain one snowy blob), with a snow drift at its back.
  if (snow) flat(p, inner * 0.55, 8, 'white', x - inner * 0.22, y - 0.004, z - inner * 0.3);
}

/** MIDWINTER 13 DEC: a fringe of icicles under a frozen lip (the falls' place), long and short by turns, pale ice and snow by turns. */
function icicles(p: THREE.Object3D, r: number, y: number, n: number, long: number, x: number, z: number): void {
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) * Math.PI * 2) / n;
    const h = k % 2 ? long * 0.6 : long;
    cone(p, 0.05, h, k % 3 ? 'silver' : 'white', x + Math.sin(a) * r, y - h, z + Math.cos(a) * r, 4).rotation.x = Math.PI;
  }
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
  if (snow) {
    flat(p, R.inner * s - 0.05, 12, 'cyan', x, W.basinY - 0.01, z);
    // Snow drifts on the ice on the sunlit (top-left) side: one in the bowls' shadow read as a grey hole.
    flat(p, 0.7 * s, 7, 'white', x - 1.2 * s, W.basinY - 0.005, z - 0.9 * s);
    flat(p, 0.5 * s, 6, 'white', x - 0.9 * s, W.basinY - 0.005, z + 1.35 * s);
  }
  // The fluted column and the BIG BOWL, then a slim stem and the small TOP BOWL. SQ 13 DEC (owner: "the water at the top"): both bowls
  // are OPEN (a stone lathe: outer wall, lip, inner wall, floor) so their water discs show; they were solid cylinders whose caps lay over
  // the water. The falls are full soft water curtains from each lip (townWater3d.ts waterCurtain).
  tube(p, 0.36, 0.5, W.bowlY - 0.3 - W.basinY + 0.06, 'steel', x, W.basinY - 0.06, z, 8); // open: both ends are hidden
  bowl(p, (W.bowlR + W.lip) * s, W.bowlR * s, 0.42, 0.33, 0.04, 12, x, W.bowlY, z, snow);
  tube(p, 0.16, 0.24, W.topY - W.bowlY - 0.12, 'steel', x, W.bowlY - 0.04, z, 6);
  bowl(p, W.topR + W.topLip, W.topR, 0.24, 0.24, 0.04, 10, x, W.topY, z, snow);
  // Midwinter: icicle fringes hang from both bowls' lips where the falls would be (open water falls in the water mesh instead).
  if (snow) {
    icicles(p, (W.bowlR + W.lip) * s, W.bowlY + 0.02, 14, 0.5, x, z);
    icicles(p, W.topR + W.topLip, W.topY + 0.02, 10, 0.34, x, z);
  }
  // THE STATUE on a stone drum that stands out of the top bowl's water (lighter bronze, fountainStatue3d.ts), turned to the first view.
  // The drum is wide enough for the coat's flare and the barrel, so the statue stands on stone and the water shows all round it.
  tube(p, W.drumR, W.drumR + 0.04, W.drumH + 0.06, 'steel', x, W.topY - 0.06, z, 8);
  flat(p, W.drumR, 8, 'silver', x, W.topY + W.drumH, z);
  fountainStatue(p, x, W.topY + W.drumH, z, Math.PI / 4, 0.8);
  // The footprint's corners (outside the round plinth): a clipped bush each with a few blooms on top (plates: 2 triangles a bloom).
  for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
    const cx = x + dx * (f.w / 2 - 0.42);
    const cz = z + dz * (f.h / 2 - 0.42);
    tube(p, 0.3, 0.36, 0.42, snow ? 'white' : 'green', cx, 0, cz, 6); // its top hides under the cone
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
