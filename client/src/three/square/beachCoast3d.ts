// BIG-BEACH-2 slice (19 Dec): South Beach runs on east past the headland. A strip of sand under a low rocky bluff, tide pools,
// rocks along the surf and sea stacks off shore, out to a small stone lighthouse on the point. Look only: every part bakes into the
// shore / sea / foam meshes of beachScene3d (no extra draw call); the walkable strip is beachMove.ts EAST_COAST.
import * as THREE from 'three';
import type { Group } from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { ball, box, cyl, mat } from '../kit.ts';
import { EAST_COAST } from './beachMove.ts';
import type { ShoreShape } from './shoreWave.ts';
import type { SwashStretch } from './beachSwash3d.ts';

type Part = (x: number, y: number, z: number) => Group;

/** The small lighthouse on the rocky point at the walk's east end (x, z). */
export const COAST_LIGHT = [26.7, 3.1] as const;

/** Where the sand meets the water along the coast walk (a little uneven, never a ruler line). */
export function coastEdge(x: number): number {
  return 5.95 + 0.14 * Math.sin(x * 1.3) + 0.08 * Math.sin(x * 3.1 + 1);
}

/** BIG-BEACH-2 slice 2: the coast walk's own rolling waves (the BIG-BEACH-1 height field): calm edge at the sand's edge, the
 *  biggest wave runs about 1.7 up the sand (to z 4.2, well short of the dune grass), a touch slower than the cove's. */
export const COAST_SHORE: ShoreShape = {
  rest: x => coastEdge(x) + 0.05,
  periodS: 8.2,
  riseShare: 0.3,
  maxRun: 1.7,
  minShare: 0.4,
  dryS: 11,
};

/** Where the coast swash runs: from behind the headland corner rocks to the rocky point (steps a little wider than the cove's). */
export const COAST_STRETCH: SwashStretch = { shape: COAST_SHORE, x0: 11.9, x1: 25.3, step: 0.335, fade: 0.9 };

function crag(p: Group, r: number, colour: PaletteName, x: number, y: number, z: number) {
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mat(colour));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  p.add(m);
  return m;
}

const SAND_X0 = 12.6, SAND_X1 = 25.4;
const BLUFF_X0 = 12.5, BLUFF_X1 = 29.5, BLUFF_TOP = 0.75;

export function dressCoast(shore: Group, sea: Group, foam: Group, part: Part, snow: boolean) {
  let seed = 41117;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  // Grey rock is a 12-face crag (36 triangles: chunky facets suit stone, and the phone budget); green clumps stay round balls.
  const rock = (p: Group, x: number, y: number, z: number, r: number, colour: PaletteName, tall = 0.76) => {
    const stone = colour === 'slate' || colour === 'steel';
    const m = stone ? crag(p, r, colour, x, y, z) : ball(p, r, colour, x, y, z, 1);
    m.scale.set(1.15, tall, 1);
    m.rotation.y = rand() * 3;
    return m;
  };
  const leafy = (i: number): PaletteName => (snow ? (i % 3 ? 'white' : 'silver') : i % 3 ? 'forest' : 'green');
  const grey = (i: number): PaletteName => (i % 2 ? 'steel' : 'slate');

  // Shallows and surf: the cyan shelf runs on to the point (the cove's own shelf stops at x 12, so they never overlap).
  for (let x = 12; x < 30; x += 0.5) {
    const tip = 8.1 + Math.sin(x * 0.78) * 0.25 + Math.cos(x * 1.65) * 0.12 - Math.max(0, x - 27.5) * 0.9;
    box(sea, 0.5, 0.13, tip - 4, 'cyan', x, -0.4, (tip + 4) / 2, 0);
  }
  // Sand from the headland gap to the point; the wet strip at the water is a touch lower and darker.
  const wetFrom = 5.25;
  box(shore, SAND_X1 - SAND_X0, 0.62, wetFrom - 0.2, 'cream', (SAND_X0 + SAND_X1) / 2, -0.62, (0.2 + wetFrom) / 2, 0);
  if (snow) {
    // Snow on the dry upper sand only, with a ragged edge like the cove's drift (the wet sand by the water stays bare).
    for (let x = SAND_X0 + 0.25; x < SAND_X1; x += 0.5) {
      const reach = 2.7 + 0.45 * Math.sin(x * 0.9) + 0.2 * Math.sin(x * 2.7 + 1);
      box(shore, 0.5, 0.606, reach - 0.2, 'white', x, -0.6, (0.2 + reach) / 2, 0);
    }
  }
  for (let x = SAND_X0 + 0.25; x < SAND_X1; x += 0.5) {
    const edge = coastEdge(x);
    box(shore, 0.5, 0.4, edge - wetFrom, 'sand', x, -0.44, (wetFrom + edge) / 2, 0);
    box(foam, 0.51, 0.03, 0.3 + rand() * 0.28, 'white', x, -0.225, edge + 0.35, 0);
    if (Math.round(x * 2) % 3) box(foam, 0.23, 0.03, 0.1, 'white', x, -0.208, edge + 0.7, 0);
  }
  // Wind ripples and a wrack line on the dry sand (flat, under the feet).
  for (let x = SAND_X0 + 0.3; x < 24; x += 0.42) {
    const z = 4.4 + 0.18 * Math.sin(x * 0.8);
    box(shore, 0.44, 0.006, 0.05, 'sand', x + 0.21, 0, z, 0).rotation.y = -Math.atan(0.14 * Math.cos(x * 0.8));
  }
  for (const [x, z] of [[14.2, 2.3], [17.4, 3.9], [21.2, 2.1], [22.8, 3.6]] as const) {
    for (let i = 0; i < 3; i++) box(shore, 0.6 - i * 0.12, 0.006, 0.035, 'sand', x + i * 0.05, 0, z + i * 0.17, 0).rotation.y = 0.25;
  }

  // The low bluff behind the walk continues the headland: a grey rock face, a green top, round trees and a few blooms.
  const bluffMid = (BLUFF_X0 + BLUFF_X1) / 2;
  box(shore, BLUFF_X1 - BLUFF_X0, BLUFF_TOP + 0.6, 11.4, 'slate', bluffMid, -0.6, -4.95, 0);
  box(shore, BLUFF_X1 - BLUFF_X0, 0.12, 11.2, snow ? 'white' : 'green', bluffMid, BLUFF_TOP, -5.05, 0);
  let i = 0;
  for (let x = 12.9; x < 25.2; x += 0.92, i++) {
    const r = 0.62 + rand() * 0.3;
    rock(shore, x + rand() * 0.3, 0.08, 0.62 - (r - 0.62), r, grey(i));
    rock(shore, x + 0.4, BLUFF_TOP + 0.05, -0.05, 0.42 + rand() * 0.3, leafy(i));
    if (!snow && i % 3 === 1) {
      for (const [dx, dz, c] of [[0.1, 0.2, 'rose'], [0.3, 0.05, 'butter']] as const) ball(shore, 0.12, c, x + 0.4 + dx, BLUFF_TOP + 0.38, dz, 0);
    }
  }
  for (const [x, z, s, k] of [[14.8, -2.4, 1.0, 0], [17.9, -1.5, 0.9, 1], [21.0, -3.0, 1.15, 2], [24.2, -1.7, 0.95, 3],
    [19.2, -6.3, 1.2, 1], [26.6, -4.2, 1.1, 0], [28.0, -1.6, 0.85, 3]] as const) {
    const g = part(x, BLUFF_TOP + 0.1, z);
    cyl(g, 0.13 * s, 0.2 * s, 1 * s, 'walnut', 0, 0, 0, 7);
    ball(g, 0.62 * s, snow ? 'silver' : k % 2 ? 'forest' : 'green', 0, 1.45 * s, 0, 1);
    ball(g, 0.45 * s, snow ? 'white' : 'forest', 0.38 * s, 1.2 * s, 0.2 * s, 1);
    ball(g, 0.42 * s, snow ? 'white' : k % 3 ? 'lime' : 'green', -0.3 * s, 1.85 * s, -0.1 * s, 1);
  }
  // Soft green rises and bush clumps on the top, so it reads as rolling headland and not a flat board.
  for (const [k, [x, z, r]] of ([[16.2, -4.0, 1.9], [22.4, -5.2, 2.3], [26.9, -2.0, 1.6], [19.6, -1.9, 1.3], [13.8, -8.8, 1.8], [27.6, -7.8, 2.0]] as const).entries()) {
    cyl(shore, r * 0.82, r, 0.3 + (k % 3) * 0.12, snow ? 'silver' : k % 2 ? 'green' : 'forest', x, BLUFF_TOP + 0.08, z, 8);
  }
  for (const [k, [x, z]] of ([[13.6, -1.6], [16.9, -0.9], [20.3, -4.4], [22.6, -1.1], [25.4, -2.9], [25.0, -6.4], [14.6, -5.0]] as const).entries()) {
    rock(shore, x, BLUFF_TOP + 0.15, z, 0.5 + (k % 3) * 0.14, leafy(k + 1));
    if (k % 2 === 0) rock(shore, x + 0.45, BLUFF_TOP + 0.12, z + 0.25, 0.34, snow ? 'white' : 'lime');
    if (!snow && k % 2) ball(shore, 0.1, k % 4 === 1 ? 'rose' : 'butter', x + 0.2, BLUFF_TOP + 0.55, z + 0.3, 0);
  }
  // Dune grass at the bluff foot (on the edge of the walk: soft, you brush through it).
  for (let k = 0; k < 9; k++) {
    const x = 13.4 + k * 1.35 + Math.sin(k * 2.1) * 0.3;
    for (let b = -1; b <= 1; b++) {
      cyl(shore, 0, 0.055, 0.42 + ((k + b + 3) % 3) * 0.1, snow ? (b ? 'silver' : 'white') : b ? 'green' : 'lime', x + b * 0.09, 0, 1.45 + (b % 2) * 0.05, 4)
        .rotation.z = b * 0.3;
    }
  }

  // Tide pools in the sand: a ring of pebbles round still cyan water, one with a starfish.
  for (const [x, z, rx, rz, star] of [[15.6, 3.3, 0.85, 0.5, true], [19.7, 2.5, 0.65, 0.42, false], [22.1, 4.3, 0.55, 0.36, false]] as const) {
    const rim = cyl(shore, 1, 1, 0.012, 'steel', x, 0, z, 12);
    rim.scale.set(rx + 0.1, 1, rz + 0.1);
    const pool = cyl(shore, 1, 1, 0.02, 'cyan', x, 0, z, 12);
    pool.scale.set(rx, 1, rz);
    const deep = cyl(shore, 1, 1, 0.024, 'sky', x + rx * 0.15, 0, z - rz * 0.1, 10);
    deep.scale.set(rx * 0.5, 1, rz * 0.45);
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9 + rand() * 0.4;
      const p = ball(shore, 0.07 + rand() * 0.05, grey(k), x + Math.cos(a) * (rx + 0.12), 0.02, z + Math.sin(a) * (rz + 0.1), 0);
      p.scale.y = 0.6;
    }
    if (star) {
      for (let k = 0; k < 5; k++) {
        const a = k * Math.PI * 0.4;
        box(shore, 0.05, 0.03, 0.14, 'clay', x - 0.3 + Math.sin(a) * 0.06, 0.02, z + 0.05 + Math.cos(a) * 0.06, 0).rotation.y = a;
      }
    }
  }

  // Rocks along the surf (out in the water, past the walk), each with a thin lip of foam. They bake with the sea (no shadow pass:
  // nothing stands near enough to catch one).
  const surfRocks: [number, number, number][] = [[12.5, 6.25, 0.75], [13.25, 6.85, 0.55], [12.0, 7.0, 0.42],
    [15.0, 6.6, 0.5], [17.6, 6.45, 0.62], [18.3, 7.0, 0.36], [20.9, 6.5, 0.48], [23.2, 6.55, 0.66], [24.0, 7.1, 0.4]];
  // Broken foam round a rock: a few short white dashes hugging it (a full white ring read as a plate).
  const lip = (x: number, z: number, r: number) => {
    for (let k = 0; k < 5; k++) {
      const a = k * 1.25 + rand() * 0.5;
      box(sea, 0.22 + r * 0.45, 0.03, 0.08, 'white', x + Math.sin(a) * r * 1.12, -0.27, z + Math.cos(a) * r * 0.98, 0).rotation.y = a + Math.PI / 2;
    }
  };
  for (const [k, [x, z, r]] of surfRocks.entries()) {
    rock(sea, x, -0.36, z, r, grey(k));
    lip(x, z, r);
  }
  // Sea stacks further out, a gull resting on one.
  for (const [k, [x, z, s]] of ([[16.4, 8.6, 1], [20.6, 7.9, 0.8], [24.4, 9.3, 1.15]] as const).entries()) {
    rock(sea, x, -0.7, z, 1.0 * s, 'slate', 1);
    rock(sea, x + 0.1 * s, 0.25 * s, z - 0.1, 0.72 * s, 'steel', 1);
    rock(sea, x - 0.05, 0.95 * s, z, 0.45 * s, k === 1 ? 'slate' : snow ? 'white' : 'green', 0.7);
    lip(x, z, 1.05 * s);
  }
  const gull = part(16.45, 1.4, 8.55);
  box(gull, 0.16, 0.12, 0.28, 'white', 0, 0, 0, 0);
  box(gull, 0.1, 0.1, 0.1, 'white', 0, 0.1, 0.14, 0);
  box(gull, 0.18, 0.05, 0.2, 'silver', 0, 0.09, -0.03, 0);
  box(gull, 0.04, 0.03, 0.08, 'orange', 0, 0.12, 0.22, 0);

  // A lantern post where the walk leaves the cove, and another at the stepping stones by the lighthouse (both at the bluff foot).
  for (const [x, z] of [[12.3, 1.05], [24.1, 1.15]] as const) {
    cyl(shore, 0.06, 0.08, 1.35, 'walnut', x, 0, z, 6);
    box(shore, 0.3, 0.06, 0.08, 'walnut', x + 0.1, 1.3, z, 0);
    cyl(shore, 0.12, 0.1, 0.24, mat('gold', 1.3), x + 0.22, 1.02, z, 6);
    cyl(shore, 0.02, 0.17, 0.12, 'night', x + 0.22, 1.26, z, 6);
    cyl(shore, 0.15, 0.17, 0.1, 'slate', x, 0, z, 7);
  }

  // The rocky point and the lighthouse.
  const [lx, lz] = COAST_LIGHT;
  for (const [k, [dx, dz, r]] of ([[0, 0, 1.65], [1.3, -1.2, 1.2], [-0.2, 1.5, 1.05], [1.5, 1.3, 0.95], [-1.1, -1.25, 0.9],
    [2.4, 0.1, 1.0], [0.6, 2.5, 0.7]] as const).entries()) {
    rock(shore, lx + dx, k ? -0.45 : -0.6, lz + dz, r, grey(k + 1));
  }
  lip(lx + 0.4, lz + 2.4, 1.1);
  // Flat stepping stones from the end of the sand, then two stone steps up to the door.
  for (const [x, z, r] of [[23.6, 2.7, 0.3], [24.2, 3.25, 0.34], [23.9, 3.9, 0.26]] as const) {
    cyl(shore, r, r + 0.03, 0.06, 'steel', x, 0, z, 8).scale.z = 0.75;
  }
  const doorTurn = -0.95; // the door looks south-west: at the walk and toward the camera
  const steps = part(lx + Math.sin(doorTurn) * 1.55, 0, lz + Math.cos(doorTurn) * 1.55);
  steps.rotation.y = doorTurn;
  box(steps, 0.7, 0.3, 0.42, 'steel', 0, 0, -0.15, 0);
  box(steps, 0.62, 0.3, 0.42, 'slate', 0, 0.3, -0.5, 0);
  const tower = part(lx, 0.6, lz);
  cyl(tower, 1.2, 1.3, 0.28, 'steel', 0, 0, 0, 12); // stone platform on the rocks
  cyl(tower, 0.92, 0.98, 0.42, 'slate', 0, 0.28, 0, 12); // base course
  cyl(tower, 0.64, 0.82, 2.2, 'cream', 0, 0.7, 0, 12); // whitewashed body
  cyl(tower, 0.735, 0.755, 0.22, 'crimson', 0, 1.55, 0, 12); // one red band
  cyl(tower, 0.86, 0.86, 0.1, 'walnut', 0, 2.9, 0, 12); // gallery floor
  for (let k = 0; k < 8; k++) {
    const a = (k + 0.5) * Math.PI / 4;
    box(tower, 0.05, 0.3, 0.05, 'walnut', Math.sin(a) * 0.8, 3.0, Math.cos(a) * 0.8, 0);
    box(tower, 0.64, 0.05, 0.05, 'walnut', Math.sin(a + Math.PI / 8) * 0.76, 3.28, Math.cos(a + Math.PI / 8) * 0.76, 0).rotation.y = a + Math.PI / 8;
  }
  cyl(tower, 0.44, 0.44, 0.55, mat('butter', 1.5), 0, 3.0, 0, 8); // the lamp room
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3;
    box(tower, 0.06, 0.55, 0.06, 'walnut', Math.sin(a) * 0.44, 3.0, Math.cos(a) * 0.44, 0);
  }
  cyl(tower, 0.5, 0.5, 0.06, 'walnut', 0, 3.55, 0, 8);
  cyl(tower, 0.04, 0.62, 0.62, 'crimson', 0, 3.6, 0, 10); // red cap like the town's towers
  if (snow) cyl(tower, 0.03, 0.45, 0.42, 'white', 0, 3.82, 0, 10);
  cyl(tower, 0.05, 0.07, 0.3, 'gold', 0, 4.2, 0, 6);
  box(tower, 0.32, 0.18, 0.03, 'gold', 0.17, 4.36, 0, 0);
  // Door, two small windows and a lamp over the door, all on the side that faces the walk and the camera.
  const front = (turn: number, r: number, y: number, w: number, h: number, colour: PaletteName | ReturnType<typeof mat>, d = 0.07) => {
    const m = box(tower, w, h, d, colour, Math.sin(turn) * r, y, Math.cos(turn) * r, 0);
    m.rotation.y = turn;
    return m;
  };
  // The door frame runs back into the wall (no gap behind it); the lamp hangs on a short bracket.
  front(doorTurn, 0.82, 0.28, 0.6, 0.88, 'walnut', 0.34);
  front(doorTurn, 0.97, 0.3, 0.44, 0.74, 'oak');
  front(doorTurn, 1.01, 0.62, 0.06, 0.06, 'gold');
  front(doorTurn, 0.8, 1.3, 0.06, 0.06, 'walnut', 0.3);
  front(doorTurn, 0.94, 1.12, 0.15, 0.18, mat('gold', 1.3));
  front(0.35, 0.77, 1.0, 0.2, 0.3, 'navy', 0.1);
  front(0.35, 0.79, 0.98, 0.26, 0.05, 'walnut', 0.12);
  front(-0.25, 0.67, 2.2, 0.18, 0.26, 'navy', 0.1);
  front(-0.25, 0.69, 2.18, 0.24, 0.05, 'walnut', 0.12);
  // A coil of rope and a small barrel on the platform beside the door.
  cyl(tower, 0.18, 0.2, 0.1, 'sand', Math.sin(doorTurn - 0.75) * 1.02, 0.28, Math.cos(doorTurn - 0.75) * 1.02, 8);
  cyl(tower, 0.15, 0.13, 0.32, 'oak', Math.sin(doorTurn + 0.7) * 1.03, 0.28, Math.cos(doorTurn + 0.7) * 1.03, 8);
  if (EAST_COAST.x1 > lx - 1.6) throw Error('the coast walk must stop before the lighthouse rocks');
}
