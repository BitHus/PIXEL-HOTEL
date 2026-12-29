// CS-1 OUTER RING C3: the land under it all, the sea, the long beach and the dock (the mock's optionC3, built for real). The meadow is one
// low-poly ground of 8-cell quads round the town (a little colour play per triangle); the sea runs from the shore line to past any view;
// the beach (dune grass, dry sand, wet sand, a bright surf line, shallows, a second wave) runs almost the whole width, with rocks and sea
// stacks where the flank ranges meet the water; washed-up driftwood, bottles (two with a note), shells, starfish, seaweed, a boot, a crate
// and a barrel lie along the tide line (LOOK ONLY: the pickups come later); a plank dock with a T-head, a crane, crates, barrels, lanterns
// and moored boats under the south road, a boathouse, a net rack, an upturned boat and a fire ring. Midwinter: snowy meadow, pale sand.
import * as THREE from 'three';
import { canalCells, SQUARE_H } from '@pixel-hotel/shared';
import type { PaletteName } from '@pixel-hotel/shared';
import { mix, pal, type RingBuilder } from './ringBuild.ts';
import { painted } from '../nature/paint3d.ts';
import { BLUE, DRIFT_L, HEMP, PALE, pole, RED, SAIL, SNOW, TIMBER, TIMBER_L } from '../beach/beachKit3d.ts';
import { boat, boathouse, boot, cockle, firePit, netRack, ringLamp, smallCask, starfish } from './ringHomes3d.ts';
import { block, chunk, shade } from './stallKit3d.ts';
import { tint, type Tone } from './townPieces3d.ts';
import type { RingTones } from './ringHills3d.ts';
import { BEACH_X0, BEACH_X1, DOCK, duneZ, RING_X0, RING_X1, RING_Z0, ringRng, SEA_Z1, shoreLine, shoreZ, tideZ } from './ringPlan.ts';

/** The land lies a hair under the town's own ground (the old land's height: no z-fight at the walls). */
const LAND_Y = -0.02;

/** THE MEADOW: 8-cell quads from the far north to the shore, the town's rectangle left out (its own ground lies there). */
function ground(b: RingBuilder, t: RingTones, w: number, h: number, rnd: () => number): void {
  const xs = new Set<number>([0, w]);
  for (let x = RING_X0; x <= RING_X1; x += 8) xs.add(x);
  const zs = new Set<number>([0, h]);
  for (let z = RING_Z0; z <= 64; z += 8) zs.add(z);
  const X = [...xs].sort((a, c) => a - c);
  const Z = [...zs].sort((a, c) => a - c);
  const tones: THREE.Color[] = t.snow
    ? [t.MEADOW, mix('white', 'silver', 0.1), t.MEADOW, mix('silver', 'white', 0.5)]
    : [t.MEADOW, t.MEADOW, mix('green', 'forest', 0.35), mix('lime', 'green', 0.5), t.MEADOW.clone().lerp(pal('forest'), 0.15)];
  for (let i = 0; i + 1 < X.length; i++)
    for (let k = 0; k + 1 < Z.length; k++) {
      const x0 = X[i]!, x1 = X[i + 1]!, z0 = Z[k]!, z1 = Z[k + 1]!;
      if (x0 >= 0 && x1 <= w && z0 >= 0 && z1 <= h) continue; // the town's own ground
      if (z0 > Math.max(shoreZ(x0), shoreZ(x1)) + 2) continue; // under the sea
      b.at((x0 + x1) / 2, (z0 + z1) / 2);
      const c1 = tones[Math.floor(rnd() * tones.length)]!;
      const c2 = tones[Math.floor(rnd() * tones.length)]!;
      b.flat([[x0, z0], [x0, z1], [x1, z1]], LAND_Y, c1);
      b.flat([[x0, z0], [x1, z1], [x1, z0]], LAND_Y, c2);
    }
}

/** THE SEA and THE BEACH. */
function seaAndBeach(b: RingBuilder, t: RingTones, rnd: () => number): void {
  const sp = shoreLine();
  const SEA = mix('navy', 'sky', 0.5);
  const SHALLOW = mix('cyan', SEA, 0.45);
  const SURF2 = mix('white', SEA, 0.5);
  // 29 DEC: the long bands along the water take every second sample (a bend there is far wider than two samples): a thousand triangles for the town.
  const half = <T>(l: readonly T[]): T[] => l.filter((_q, i) => i % 2 === 0 || i === l.length - 1);
  const far = half(sp);
  // The sea: one strip per piece of shore, from the water's edge out past any view.
  for (let i = 0; i + 1 < far.length; i++) {
    const a = far[i]!, c = far[i + 1]!;
    b.at((a[0] + c[0]) / 2, (a[1] + SEA_Z1) / 2);
    b.flat([[a[0], a[1]], [a[0], SEA_Z1], [c[0], SEA_Z1], [c[0], c[1]]], 0.05, SEA);
  }
  // Past the shore line's ends: the sea runs on to the land's edge.
  for (const [x0, x1, zz] of [[RING_X0, sp[0]![0], sp[0]![1]], [sp[sp.length - 1]![0], RING_X1, sp[sp.length - 1]![1]]] as const) {
    if (x1 <= x0) continue;
    b.at((x0 + x1) / 2, (zz + SEA_Z1) / 2);
    b.flat([[x0, zz], [x0, SEA_Z1], [x1, SEA_Z1], [x1, zz]], 0.05, SEA);
  }
  // Wave flecks out on the water.
  for (let i = 0; i < 48; i++) {
    const x = -90 + rnd() * 230;
    const z = 60 + rnd() * 26;
    const len = 1.2 + rnd() * 1.8;
    b.at(x, z, true);
    b.flat([[x - len / 2, z - 0.07], [x - len / 2, z + 0.07], [x + len / 2, z + 0.07], [x + len / 2, z - 0.07]], 0.068, SURF2);
  }
  // The sand, in 8-cell pieces (each its own part): from the dune's edge to just past the water's edge.
  const SAND: THREE.Color = t.snow ? mix('sand', 'white', 0.45) : pal('sand');
  for (let x0 = BEACH_X0; x0 < BEACH_X1; x0 += 8) {
    const x1 = Math.min(BEACH_X1, x0 + 8);
    const pts: [number, number][] = [];
    for (let x = x0; x <= x1 + 1e-6; x += 2) pts.push([x, duneZ(x)]);
    for (let x = x1; x >= x0 - 1e-6; x -= 2) pts.push([x, shoreZ(x) + 0.6]);
    b.at((x0 + x1) / 2, 50);
    b.flat(pts, 0.06, SAND);
  }
  const beach = sp.filter((p) => p[0] > BEACH_X0 && p[0] < BEACH_X1);
  b.ribbon(half(beach).map((p) => [p[0], p[1] - 0.9] as [number, number]), 1.8, 0.065, t.snow ? mix('tan', 'white', 0.3) : pal('tan')); // wet sand
  b.ribbon(half(beach).map((p) => [p[0], p[1] - 3.2] as [number, number]), 0.5, 0.066, mix(SAND, 'white', 0.3)); // the dry high-water line
  b.ribbon(half(beach).map((p) => [p[0], p[1] + 2.6] as [number, number]), 4.2, 0.062, SHALLOW); // shallows
  b.ribbon(far.map((p) => [p[0], p[1] + 0.45] as [number, number]), 0.7, 0.07, mix('white', SEA, 0.05)); // surf
  b.ribbon(far.map((p) => [p[0], p[1] + 3.4] as [number, number]), 0.35, 0.072, SURF2); // second wave
  // Dune grass along the top of the beach (Midwinter: pale and bent).
  const grass = t.snow ? ['#b9a78c', '#a8987f', '#c7b79c'].map((k) => new THREE.Color(k)) : ['lime', 'green', 'sand'].map((k) => pal(k as PaletteName));
  let tuft = 0;
  for (let x = BEACH_X0 + 1; x < BEACH_X1 - 1; x += 0.8 + rnd() * 1.4, tuft++) {
    if (Math.abs(x - DOCK.x) < 2.5 || Math.abs(x - 8) < 1.6 || Math.abs(x + 14) < 1.6) continue;
    b.at(x, duneZ(x), true);
    // MIDWINTER BUDGET 19 DEC: under snow one blade of three pokes out (the rolls still run, so nothing after it moves).
    for (let k = 0; k < 3; k++) {
      const [hh, c, gx, gz, turn] = [0.45 + rnd() * 0.45, grass[Math.floor(rnd() * 3)]!, x + (rnd() - 0.5) * 0.6, duneZ(x) - 0.2 + rnd() * 0.7, rnd() * 6];
      // 27 DEC: a tuft that fans out from one foot (lone upright spikes read as thorns); in winter low dry straw, one tuft of three above the snow.
      if (!t.snow || tuft % 3 === 0) b.blade(x, 0.05, duneZ(x) + 0.1, (gx - x) * 1.1 + (k - 1) * 0.26, hh * (t.snow ? 0.75 : 1), (gz - duneZ(x) - 0.15) * 0.8, turn, c);
    }
  }
  // Rocks and sea stacks where the ranges meet the sea, both ends of the beach.
  const rockTone: PaletteName[] = ['steel', 'slate', 'steel', 'silver'];
  // (29 Dec: past a beach's length from the sand a rock is a plain 8-face one, without its small neighbour.)
  for (const p of sp) {
    if (p[0] > BEACH_X0 + 2 && p[0] < BEACH_X1 - 2) continue;
    if (p[0] < -100 || p[0] > 140) continue;
    b.at(p[0], p[1]);
    const near = p[0] > -64 && p[0] < 112;
    if (rnd() < 0.9) b.gem(1 + rnd() * 1.2, rockTone[Math.floor(rnd() * 4)]!, p[0] + (rnd() - 0.5), 0.2 + rnd() * 0.5, p[1] - 0.4 - rnd() * 2, 1 + rnd() * 0.5, 0.7 + rnd() * 0.7, 1, rnd() * 6, near);
    if (rnd() < 0.6) {
      const [r, c, x, z, turn] = [0.5 + rnd() * 0.7, rnd() < 0.5 ? 'slate' as const : 'dusk' as const, p[0] + (rnd() - 0.5) * 1.2, p[1] + 0.2 + rnd() * 1.6, rnd() * 6];
      if (near) b.gem(r, c, x, 0.1, z, 1.2, 0.7, 1, turn);
    }
    if (rnd() < 0.2) {
      const sx = p[0] + (rnd() - 0.5) * 2;
      const sz = p[1] + 3 + rnd() * 6;
      b.at(sx, sz);
      b.gem(0.9 + rnd() * 0.8, 'slate', sx, 0.5, sz, 1, 1.2 + rnd() * 1.2, 1, rnd() * 6, true);
      b.disc(2, 1.4, mix('white', SEA, 0.3), sx, 0.066, sz + 0.2, 8);
    }
  }
  for (const [x, z, s] of [[BEACH_X0 - 1, 52, 1.6], [BEACH_X0 + 1.4, 54.4, 1.1], [BEACH_X1 + 1, 52.6, 1.6], [BEACH_X1 - 1.6, 54.4, 1.1], [BEACH_X1 - 0.4, 50.4, 1.3], [BEACH_X0 + 0.4, 49.6, 1.3]] as const) {
    b.at(x, z);
    b.gem(s, rnd() < 0.5 ? 'steel' : 'slate', x, 0.5, z, 1.3, 1, 1, rnd() * 6, true);
  }
}

/** THE DOCK under the south road, with its boats, the boathouse, a net rack, an upturned boat and a fire ring. */
function dock(b: RingBuilder, rnd: () => number, snow: boolean): void {
  const [WOOD, WOOD_L, POST] = [new THREE.Color('#9a7a60'), new THREE.Color('#a98a6e'), new THREE.Color('#6c5143')];
  const { x: DX, z0: DZ0, z1: DZ1 } = DOCK;
  const n = Math.round((DZ1 - DZ0) / 0.5);
  // The pier in four parts along its length (each its own part, so the culling keeps only what is in view): planks of uneven length on a dark bed.
  for (let i = 0; i < n; i++) {
    if (i % 9 === 0) b.at(DX, DZ0 + i * 0.5 + 2);
    b.top(2.8 + rnd() * 0.24, 0.45, i % 3 ? WOOD : WOOD_L, DX, 0.72, DZ0 + 0.25 + i * 0.5);
    if (i % 9 === 0) {
      const m = Math.min(9, n - i) * 0.5;
      b.box(2.76, 0.2, m, POST, DX, 0.5, DZ0 + i * 0.5 + m / 2);
    }
  }
  const post = (x: number, z: number, y1: number): void => {
    b.at(x, z);
    b.prop((g) => {
      pole(g, [0, -0.1, 0], [0, y1, 0], 0.18, 0.16, shade('#6c5143'), snow ? SNOW : PALE, 0, 1, 5);
    }, x, 0, z);
  };
  for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) post(DX + s * 1.5, DZ0 + 1 + (i * (DZ1 - DZ0 - 1)) / 6, 1.12);
  b.at(DX, (DZ0 + DZ1) / 2);
  for (const s of [-1, 1]) b.box(0.09, 0.1, DZ1 - DZ0 - 4, POST, DX + s * 1.5, 0.95, (DZ0 + DZ1) / 2 - 2);
  // The T-head, its posts, bollards, the crane, crates and casks.
  b.at(DX, DZ1 + 1.2);
  b.box(8.9, 0.2, 3.1, POST, DX, 0.5, DZ1 + 1.2);
  for (let i = 0; i < 18; i++) b.top(0.45, 3.2 + rnd() * 0.24, i % 3 ? WOOD : WOOD_L, DX - 4.25 + i * 0.5, 0.72, DZ1 + 1.2);
  for (const x of [-4.2, 4.2]) for (const dz of [-0.2, 2.6]) post(DX + x, DZ1 + dz, 1.12);
  b.at(DX + 2, DZ1 + 1.6);
  b.prop((g) => {
    pole(g, [1.2, 0, 0], [1.2, 3.7, 0], 0.22, 0.17, TIMBER, PALE, 0, 1, 7);
    pole(g, [1.7, 3.1, 0], [-1.5, 3.75, 0], 0.15, 0.11, TIMBER, PALE, 0, 1, 6);
    pole(g, [1.2, 2.0, 0], [0.1, 3.4, 0], 0.09, 0.09, TIMBER, PALE, 0, 1, 5);
    pole(g, [-1.3, 1.6, 0], [-1.3, 3.65, 0], 0.03, 0.03, HEMP, HEMP, 0, 1, 4);
    painted(chunk(g, 0.7, 0.6, 0.7, TIMBER_L, -1.3, 1.1, 0, 0.09), 'planks');
  }, DX + 2, 0.72, DZ1 + 1.6);
  for (const [x, z, s, y] of [[-3.4, DZ1 + 0.6, 0.7, 0], [-2.6, DZ1 + 0.7, 0.6, 0], [-3.1, DZ1 + 0.7, 0.5, 0.7], [0.8, DZ0 + 3.4, 0.6, 0], [-0.7, DZ0 + 8, 0.5, 0]] as const) {
    b.at(DX + x, z);
    b.prop((g) => {
      painted(chunk(g, s, s, s, TIMBER_L, 0, 0, 0, 0.08), 'planks');
      if (snow) block(g, s * 0.92, 0.08, s * 0.92, SNOW, 0, s - 0.01, 0);
    }, DX + x, 0.72 + y, z, rnd());
  }
  for (const [x, z] of [[-0.8, DZ1 - 1.4], [-0.3, DZ1 - 0.6], [0.7, DZ0 + 5]] as const) {
    b.at(DX + x, z);
    b.prop((g) => smallCask(g, 0, 0, 0, snow), DX + x, 0.72, z);
  }
  // Lanterns on posts along the pier: the glass glows at night (the square's glow material).
  for (const z of [DZ0 + 0.4, (DZ0 + DZ1) / 2, DZ1 + 2.4]) {
    b.at(DX - 1.24, z);
    b.prop((g) => ringLamp(g, 1.75, snow), DX - 1.24, 0.72, z);
  }
  // Moored boats with their ropes, two out on the water.
  const afloat = (x: number, z: number, ry: number, hull: Tone, sail: Tone | undefined, len: number): void => {
    b.at(x, z);
    b.prop((g) => boat(g, { len, hull, sail, snow }), x, -0.12 * len + 0.14, z, ry);
  };
  afloat(DX + 3.2, 58.4, Math.PI / 2, BLUE, SAIL, 2.9);
  afloat(DX - 3.4, 61.6, -Math.PI / 2, TIMBER, RED, 2.7);
  afloat(DX + 3.4, 64.2, Math.PI / 2, RED, undefined, 2.3);
  afloat(DX - 6.6, DZ1 + 3.2, 0.1, RED, SAIL, 3.4);
  afloat(DX + 7, DZ1 + 4, -0.2, TIMBER, SAIL, 3.2);
  for (const [x, z] of [[DX + 1.6, 58.4], [DX - 1.6, 61.6], [DX + 1.6, 64.2]] as const) {
    b.at(x, z);
    b.box(1.2, 0.03, 0.03, 'tan', x + (x > DX ? 0.4 : -0.4), 0.8, z);
  }
  afloat(70, 74, 0.4, BLUE, RED, 4.4);
  afloat(-8, 78, -0.3, RED, SAIL, 3.8);
  // The boathouse on the sand next to the dock; a net rack, an upturned boat, a fire ring with driftwood round it.
  b.at(DX + 7.6, 49.6);
  b.prop((g) => boathouse(g, snow), DX + 7.6, 0, 49.6);
  b.at(DX - 5.2, 49.4);
  b.prop(netRack, DX - 5.2, 0, 49.4);
  b.at(DX - 10, 51.6);
  b.prop((g) => boat(g, { len: 2.6, hull: RED, over: true }), DX - 10, 0, 51.6, 0.4);
  b.at(DX - 4, 52.6);
  b.prop(firePit, DX - 4, 0.02, 52.6);
  for (let i = 0; i < 3; i++) driftwood(b, rnd, DX - 4 + Math.cos(i * 2.1) * 1.4, 52.6 + Math.sin(i * 2.1) * 1.0, 1.1, i * 2.1);
}

/** A drift log with a stub of a branch. */
function driftwood(b: RingBuilder, rnd: () => number, x: number, z: number, len: number, ry: number): void {
  const tone = ['#a18b76', '#8f7a67', '#b09a84'].map((k) => new THREE.Color(k));
  b.at(x, z);
  const g = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z);
  b.tube(0.2, 0.24, len, 6, tone[Math.floor(rnd() * 3)]!, -len / 2, 0.2, 0, 0, -Math.PI / 2, true, g);
  b.tube(0.07, 0.1, len * 0.4, 4, tone[0]!, len * 0.1, 0.3, 0.15, 0.6, -Math.PI / 2 + 0.5, false, g);
}

/** The things the sea left on the beach (look only; the pickups come later). */
function washedUp(b: RingBuilder, rnd: () => number, snow: boolean): void {
  const g = (x: number, z: number, ry: number, s = 1): THREE.Matrix4 => {
    b.at(x, z, true);
    return new THREE.Matrix4().compose(new THREE.Vector3(x, 0.06, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));
  };
  const bottle = (x: number, z: number, ry: number, glass: PaletteName, note: boolean): void => {
    const m = g(x, z, ry, 1.6);
    b.tube(0.13, 0.13, 0.5, 6, glass, -0.25, 0.13, 0, 0, -Math.PI / 2, true, m);
    b.tube(0.06, 0.08, 0.2, 5, glass, 0.25, 0.13, 0, 0, -Math.PI / 2, false, m);
    b.box(0.08, 0.1, 0.1, 'walnut', 0.47, 0.08, 0, 0, 0, m);
    if (note) b.box(0.3, 0.1, 0.12, 'cream', 0, 0.08, 0, 0, 0, m);
  };
  const small = (x: number, z: number, ry: number, build: (g: THREE.Group) => void, tilt = 0): void => {
    b.at(x, z, true);
    b.prop((g) => { g.rotation.z = tilt; build(g); }, x, 0.06, z, ry);
  };
  const shell = (x: number, z: number, c: PaletteName): void => small(x, z, rnd() * 6, (g) => cockle(g, tint(c, 'white', 0.35)));
  const star = (x: number, z: number): void => small(x, z, rnd() * 6, starfish);
  const seaweed = (x: number, z: number): void => {
    b.at(x, z, true);
    // A wet heap: flat lobes over each other, no loose sticks.
    for (let i = 0; i < 3; i++) b.disc(0.42 - i * 0.09, 0.2 + rnd() * 0.08, mix('forest', i % 2 ? 'green' : 'walnut', 0.3), x + (rnd() - 0.5) * 0.5, 0.075 + i * 0.012, z + (rnd() - 0.5) * 0.24, 7);
  };
  const oldBoot = (x: number, z: number, ry: number): void => small(x, z, ry, boot);
  const crate = (x: number, z: number, ry: number, tilt: number): void => small(x, z, ry, (g) => void painted(chunk(g, 0.8, 0.8, 0.8, DRIFT_L, 0, -0.2, 0, 0.09), 'planks'), tilt);
  const barrel = (x: number, z: number, ry: number): void => small(x, z, ry, (g) => smallCask(g, -0.35, 0.3, 0, snow), -Math.PI / 2 + 0.1);
  const along = (x: number, dz: number): [number, number] => [x, tideZ(x) + dz];
  for (const [x, len, ry] of [[-44, 2.4, -0.3], [-33, 2.6, 0.3], [-12, 3.2, -0.2], [4.4, 2.2, 0.5], [17, 2.8, 2.9], [47, 3.4, 0.1], [62, 2.4, -0.4], [78, 3, 0.6], [91, 2.6, 2.6]] as const) {
    const [px, pz] = along(x, -rnd() * 1.2);
    driftwood(b, rnd, px, pz, len, ry);
  }
  for (const [x, c, note] of [[-24, 'cyan', true], [12, 'green', false], [54, 'cyan', false], [70.6, 'green', true], [13.6, 'cyan', true]] as const) {
    const [px, pz] = along(x, 0.4);
    bottle(px, pz, rnd() * 6, c, note);
  }
  const shellTones: PaletteName[] = ['rose', 'white', 'butter', 'cream', 'orchid'];
  for (let i = 0; i < 26; i++) {
    const x = BEACH_X0 + 2 + rnd() * (BEACH_X1 - BEACH_X0 - 4);
    if (Math.abs(x - DOCK.x) < 2) continue;
    const [px, pz] = along(x, -0.6 + rnd() * 1.8);
    const c = shellTones[Math.floor(rnd() * shellTones.length)]!;
    // MIDWINTER: two of three lie under the snow (the roll still runs, so the rest stays put).
    if (snow && i % 3) rnd();
    else shell(px, pz, c);
  }
  for (const x of snow ? [-28, 23.4, 40, 82] : [-42, -28, -2, 23.4, 36, 40, 66, 82, 92]) {
    const [px, pz] = along(x, rnd());
    star(px, pz);
  }
  if (!snow)
    for (let i = 0; i < 18; i++) {
      const x = BEACH_X0 + 2 + rnd() * (BEACH_X1 - BEACH_X0 - 4);
      const [px, pz] = along(x, 0.8 + rnd());
      seaweed(px, pz);
    }
  oldBoot(...along(-18.6, 0.3), 0.8);
  oldBoot(...along(19.4, 0.6), 2.2);
  crate(...along(42.6, -0.5), 0.2, 0.3);
  crate(...along(-6, -0.6), 0.5, 0.3);
  crate(...along(74, -0.8), -0.3, -0.2);
  barrel(...along(10.4, -0.2), 1.1);
  barrel(...along(58.6, -0.4), 0.4);
}

/** The canal out of the south wall's water gate, across the meadow and the sand to the sea (when the town's canal leaves by the south). */
function canalOut(b: RingBuilder, t: RingTones, h: number): void {
  const out = [...canalCells()].map((k) => k.split(',').map(Number) as [number, number]).filter(([, r]) => r === SQUARE_H - 1);
  if (out.length === 0) return;
  const x0 = Math.min(...out.map((o) => o[0]));
  const x1 = Math.max(...out.map((o) => o[0])) + 1;
  const cx = (x0 + x1) / 2;
  const pts: [number, number][] = [[cx, h + 0.9], [cx, h + 8], [cx + 0.6, h + 13], [cx + 1, shoreZ(cx + 1) + 1]];
  b.ribbon(pts, x1 - x0 + 0.4, 0.5 - 0.47, 'silver');
  b.ribbon(pts, x1 - x0 - 0.3, 0.07, t.snow ? mix('sky', 'white', 0.55) : pal('sky'));
}

/** The land, sea, beach, washed-up things, dock and canal mouth. */
export function buildRingCoast(b: RingBuilder, t: RingTones, w: number, h: number): void {
  const rnd = ringRng(11);
  ground(b, t, w, h, rnd);
  seaAndBeach(b, t, rnd);
  washedUp(b, rnd, t.snow);
  dock(b, rnd, t.snow);
  canalOut(b, t, h);
}
