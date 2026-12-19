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
  // The sea: one strip per shore sample, from the water's edge out past any view.
  for (let i = 0; i + 1 < sp.length; i++) {
    const a = sp[i]!, c = sp[i + 1]!;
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
    for (let x = x0; x <= x1 + 1e-6; x += 1) pts.push([x, duneZ(x)]);
    for (let x = x1; x >= x0 - 1e-6; x -= 1) pts.push([x, shoreZ(x) + 0.6]);
    b.at((x0 + x1) / 2, 50);
    b.flat(pts, 0.06, SAND);
  }
  const beach = sp.filter((p) => p[0] > BEACH_X0 && p[0] < BEACH_X1);
  b.ribbon(beach.map((p) => [p[0], p[1] - 0.9] as [number, number]), 1.8, 0.065, t.snow ? mix('tan', 'white', 0.3) : pal('tan')); // wet sand
  b.ribbon(beach.map((p) => [p[0], p[1] - 3.2] as [number, number]), 0.5, 0.066, mix(SAND, 'butter', 0.6)); // the dry high-water line
  b.ribbon(beach.map((p) => [p[0], p[1] + 2.6] as [number, number]), 4.2, 0.062, SHALLOW); // shallows
  b.ribbon(sp.map((p) => [p[0], p[1] + 0.45] as [number, number]), 0.7, 0.07, mix('white', SEA, 0.05)); // surf
  b.ribbon(sp.map((p) => [p[0], p[1] + 3.4] as [number, number]), 0.35, 0.072, SURF2); // second wave
  // Dune grass along the top of the beach (Midwinter: pale and bent).
  const grass: PaletteName[] = t.snow ? ['silver', 'cream', 'white'] : ['lime', 'green', 'butter'];
  for (let x = BEACH_X0 + 1; x < BEACH_X1 - 1; x += 0.8 + rnd() * 1.4) {
    if (Math.abs(x - DOCK.x) < 2.5 || Math.abs(x - 8) < 1.6 || Math.abs(x + 14) < 1.6) continue;
    b.at(x, duneZ(x), true);
    // MIDWINTER BUDGET 19 DEC: under snow one blade of three pokes out (the rolls still run, so nothing after it moves).
    for (let k = 0; k < 3; k++) {
      const [hh, c, gx, gz, turn] = [0.45 + rnd() * 0.45, grass[Math.floor(rnd() * 3)]!, x + (rnd() - 0.5) * 0.6, duneZ(x) - 0.2 + rnd() * 0.7, rnd() * 6];
      if (!t.snow || k === 0) b.cone(0.1, hh, 3, c, gx, 0.05, gz, turn);
    }
  }
  // Rocks and sea stacks where the ranges meet the sea, both ends of the beach.
  const rockTone: PaletteName[] = ['steel', 'slate', 'steel', 'silver'];
  for (const p of sp) {
    if (p[0] > BEACH_X0 + 2 && p[0] < BEACH_X1 - 2) continue;
    if (p[0] < -100 || p[0] > 140) continue;
    b.at(p[0], p[1]);
    if (rnd() < 0.9) b.gem(1 + rnd() * 1.2, rockTone[Math.floor(rnd() * 4)]!, p[0] + (rnd() - 0.5), 0.2 + rnd() * 0.5, p[1] - 0.4 - rnd() * 2, 1 + rnd() * 0.5, 0.7 + rnd() * 0.7, 1, rnd() * 6, true);
    if (rnd() < 0.6) b.gem(0.5 + rnd() * 0.7, rnd() < 0.5 ? 'slate' : 'dusk', p[0] + (rnd() - 0.5) * 1.2, 0.1, p[1] + 0.2 + rnd() * 1.6, 1.2, 0.7, 1, rnd() * 6);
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

/** A boat: hull, bow, gunwale, a mast and sail (or none); y = the waterline. */
function boat(b: RingBuilder, x: number, z: number, ry: number, sail: PaletteName | null, s: number): void {
  const g = new THREE.Matrix4().compose(new THREE.Vector3(x, 0.07, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));
  b.at(x, z);
  b.box(2.4, 0.5, 1.0, 'walnut', 0, 0, 0, 0, 0, g);
  b.box(0.5, 0.5, 0.7, 'walnut', 1.4, 0.05, 0, 0, 0, g);
  b.box(2.5, 0.1, 1.1, 'tan', 0, 0.45, 0, 0, 0, g);
  b.box(2.2, 0.06, 0.8, 'oak', 0, 0.5, 0, 0, 0, g);
  if (sail) {
    b.box(0.1, 2.4, 0.1, 'oak', 0.1, 0.5, 0, 0, 0, g);
    b.box(0.06, 1.6, 1.5, sail, 0.2, 1.2, 0, 0, 0, g);
    b.box(0.3, 0.2, 0.04, 'crimson', 0.26, 2.9, 0, 0, 0, g);
  }
}

/** THE DOCK under the south road, with its boats, the boathouse, a net rack, an upturned boat and a fire ring. */
function dock(b: RingBuilder, rnd: () => number): void {
  const { x: DX, z0: DZ0, z1: DZ1 } = DOCK;
  const n = Math.round((DZ1 - DZ0) / 0.5);
  // The pier in four parts along its length (each its own part, so the culling keeps only what is in view).
  for (let i = 0; i < n; i++) {
    if (i % 9 === 0) b.at(DX, DZ0 + i * 0.5 + 2);
    b.box(2.8, 0.16, 0.44, i % 2 ? 'oak' : 'tan', DX, 0.56, DZ0 + 0.25 + i * 0.5);
  }
  for (let i = 0; i <= 6; i++)
    for (const s of [-1, 1]) {
      const z = DZ0 + 1 + (i * (DZ1 - DZ0 - 1)) / 6;
      b.at(DX, z);
      b.box(0.3, 1.0, 0.3, 'walnut', DX + s * 1.45, -0.1, z);
      b.box(0.34, 0.12, 0.34, 'oak', DX + s * 1.45, 0.9, z);
    }
  b.at(DX, (DZ0 + DZ1) / 2);
  for (const s of [-1, 1]) b.box(0.12, 0.12, DZ1 - DZ0 - 4, 'walnut', DX + s * 1.45, 1.1, (DZ0 + DZ1) / 2 - 2);
  // The T-head, its posts, bollards, the crane, crates and barrels.
  b.at(DX, DZ1 + 1.2);
  for (let i = 0; i < 18; i++) b.box(0.44, 0.16, 3.2, i % 2 ? 'oak' : 'tan', DX - 4.25 + i * 0.5, 0.58, DZ1 + 1.2);
  for (const x of [-4.2, -1.4, 1.4, 4.2]) for (const dz of [-0.2, 2.6]) b.box(0.3, 1.0, 0.3, 'walnut', DX + x, -0.1, DZ1 + dz);
  for (const x of [-3.8, 3.8]) for (const dz of [0, 2.4]) b.tube(0.16, 0.18, 0.4, 6, 'night', DX + x, 0.74, DZ1 + dz, 0, 0, true);
  b.box(0.34, 3.6, 0.34, 'walnut', DX + 3.2, 0.74, DZ1 + 1.6);
  b.box(3.0, 0.24, 0.24, 'oak', DX + 2.0, 4.1, DZ1 + 1.6, 0, -0.25);
  b.box(0.04, 1.6, 0.04, 'outline', DX + 0.7, 2.6, DZ1 + 1.6);
  b.box(0.7, 0.6, 0.7, 'oak', DX + 0.7, 2.0, DZ1 + 1.6);
  for (const [x, z, c, s, y] of [[-3.4, DZ1 + 0.6, 'oak', 0.7, 0], [-2.6, DZ1 + 0.7, 'walnut', 0.6, 0], [-3.1, DZ1 + 0.7, 'tan', 0.5, 0.7], [0.8, DZ0 + 3.4, 'oak', 0.6, 0], [-0.7, DZ0 + 8, 'crimson', 0.5, 0]] as const) {
    b.at(DX + x, z);
    b.box(s, s, s, c, DX + x, 0.74 + y, z, rnd());
  }
  for (const [x, z] of [[-0.8, DZ1 - 1.4], [-0.3, DZ1 - 0.6], [0.7, DZ0 + 5]] as const) {
    b.at(DX + x, z);
    b.tube(0.3, 0.34, 0.7, 8, 'oak', DX + x, 0.74, z, 0, 0, true);
    b.tube(0.35, 0.35, 0.08, 8, 'steel', DX + x, 1.0, z);
  }
  // Lanterns on posts along the pier: the glass glows at night (the square's glow material).
  for (const z of [DZ0 + 0.4, (DZ0 + DZ1) / 2, DZ1 + 2.4]) {
    b.at(DX - 1.3, z);
    b.box(0.14, 1.9, 0.14, 'night', DX - 1.3, 0.74, z);
    b.box(0.46, 0.1, 0.46, 'night', DX - 1.3, 2.96, z);
    b.glow().box(0.34, 0.34, 0.34, mix('gold', 'butter', 0.3), DX - 1.3, 2.62, z);
  }
  // Moored boats with their ropes, two out on the water.
  boat(b, DX + 3.2, 58.4, Math.PI / 2, 'cream', 1.2);
  boat(b, DX - 3.4, 61.6, -Math.PI / 2, 'crimson', 1.1);
  boat(b, DX + 3.4, 64.2, Math.PI / 2, null, 0.9);
  boat(b, DX - 6.6, DZ1 + 3.2, 0.1, 'butter', 1.4);
  boat(b, DX + 7, DZ1 + 4, -0.2, 'cream', 1.3);
  for (const [x, z] of [[DX + 1.6, 58.4], [DX - 1.6, 61.6], [DX + 1.6, 64.2]] as const) {
    b.at(x, z);
    b.box(1.2, 0.03, 0.03, 'tan', x + (x > DX ? 0.4 : -0.4), 0.8, z);
  }
  boat(b, 70, 74, 0.4, 'crimson', 1.9);
  boat(b, -8, 78, -0.3, 'cream', 1.6);
  // The boathouse on the sand next to the dock (a hip roof, two lit windows, a chimney).
  {
    const x = DX + 7.6, z = 49.6;
    b.at(x, z);
    b.box(4.4, 2.0, 3.2, 'oak', x, 0, z);
    b.box(4.6, 0.3, 3.4, 'walnut', x, 2.0, z);
    b.cone(3.4 * 0.86, 1.7, 4, 'navy', x, 2.3, z, Math.PI / 4);
    b.box(1.6, 1.5, 0.1, 'walnut', x, 0, z + 1.62);
    b.box(0.4, 1.2, 0.4, 'steel', x + 1.4, 2.6, z - 0.6);
    b.glow();
    for (const dx of [-1.4, 1.4]) b.box(0.4, 0.4, 0.1, mix('gold', 'orange', 0.2), x + dx, 1.1, z + 1.62);
  }
  // A net rack, an upturned boat, a fire ring with driftwood round it.
  {
    const x = DX - 6.4, z = 49.4;
    b.at(x + 1.2, z);
    for (let i = 0; i < 3; i++) b.box(0.12, 1.6, 0.12, 'walnut', x + i * 1.2, 0, z);
    b.box(2.5, 0.08, 0.08, 'walnut', x + 1.2, 1.5, z);
    b.box(2.3, 1.0, 0.04, mix('tan', 'sand', 0.4), x + 1.2, 0.5, z);
  }
  {
    const x = DX - 10, z = 51.6;
    const g = new THREE.Matrix4().makeRotationY(0.4).setPosition(x, 0, z);
    b.at(x, z);
    b.box(2.3, 0.14, 1.1, 'crimson', 0, 0, 0, 0, 0, g);
    b.box(2.2, 0.42, 1.0, 'walnut', 0, 0.14, 0, 0, 0, g);
    b.box(2.0, 0.12, 0.16, 'oak', 0, 0.56, 0, 0, 0, g);
  }
  {
    const x = DX - 4, z = 52.6;
    b.at(x, z);
    b.tube(0.55, 0.65, 0.16, 7, 'slate', x, 0, z, 0, 0, true);
    b.box(0.3, 0.4, 0.3, 'orange', x, 0.14, z);
    for (let i = 0; i < 3; i++) driftwood(b, rnd, x + Math.cos(i * 2.1) * 1.4, z + Math.sin(i * 2.1) * 1.0, 1.1, i * 2.1);
  }
}

/** A drift log with a stub of a branch. */
function driftwood(b: RingBuilder, rnd: () => number, x: number, z: number, len: number, ry: number): void {
  const tone: PaletteName[] = ['tan', 'oak', 'sand'];
  b.at(x, z);
  const g = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z);
  b.tube(0.2, 0.24, len, 6, tone[Math.floor(rnd() * 3)]!, -len / 2, 0.2, 0, 0, -Math.PI / 2, true, g);
  b.tube(0.07, 0.1, len * 0.4, 4, 'tan', len * 0.1, 0.3, 0.15, 0.6, -Math.PI / 2 + 0.5, false, g);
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
  const shell = (x: number, z: number, c: PaletteName): void => {
    const m = g(x, z, rnd() * 6, 1.5);
    b.tube(0.2, 0.26, 0.1, 5, c, 0, 0, 0, 0, 0, true, m);
    b.box(0.1, 0.12, 0.1, 'white', 0, 0.06, 0.12, 0, 0, m);
  };
  const starfish = (x: number, z: number): void => {
    const m = g(x, z, rnd() * 6, 1.6);
    for (let i = 0; i < 5; i++) b.box(0.12, 0.06, 0.42, 'orange', Math.sin(i * 1.2566) * 0.16, 0.02, Math.cos(i * 1.2566) * 0.16, (i * Math.PI * 2) / 5, 0, m);
    b.box(0.16, 0.08, 0.16, 'gold', 0, 0.02, 0, 0, 0, m);
  };
  const seaweed = (x: number, z: number): void => {
    const m = g(x, z, rnd() * 6);
    const tone: PaletteName[] = ['forest', 'pine', 'green'];
    for (let i = 0; i < 4; i++) b.box(0.5 + rnd() * 0.5, 0.04, 0.12, tone[Math.floor(rnd() * 3)]!, (rnd() - 0.5) * 0.6, 0.01, (rnd() - 0.5) * 0.6, rnd() * 3, 0, m);
  };
  const boot = (x: number, z: number, ry: number): void => {
    const m = g(x, z, ry, 1.5);
    b.box(0.3, 0.5, 0.3, 'walnut', 0, 0, 0, 0, 0, m);
    b.box(0.5, 0.22, 0.3, 'walnut', 0.15, 0, 0, 0, 0, m);
    b.box(0.54, 0.06, 0.34, 'night', 0.14, 0, 0, 0, 0, m);
  };
  const crate = (x: number, z: number, ry: number, tilt: number): void => {
    const m = g(x, z, ry);
    b.box(0.8, 0.8, 0.8, 'oak', 0, -0.2, 0, 0, tilt, m);
    for (const s of [-1, 1]) b.box(0.84, 0.1, 0.1, 'walnut', 0, 0.15 + s * 0.25, 0.41, 0, tilt, m);
  };
  const barrel = (x: number, z: number, ry: number): void => {
    const m = g(x, z, ry);
    b.tube(0.38, 0.38, 0.9, 8, 'oak', -0.45, 0.36, 0, 0, -Math.PI / 2, true, m);
    for (const dx of [-0.3, 0.3]) b.tube(0.4, 0.4, 0.08, 8, 'steel', dx - 0.04, 0.36, 0, 0, -Math.PI / 2, false, m);
  };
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
    shell(px, pz, shellTones[Math.floor(rnd() * shellTones.length)]!);
  }
  for (const x of [-42, -28, -2, 23.4, 36, 40, 66, 82, 92]) {
    const [px, pz] = along(x, rnd());
    starfish(px, pz);
  }
  if (!snow)
    for (let i = 0; i < 18; i++) {
      const x = BEACH_X0 + 2 + rnd() * (BEACH_X1 - BEACH_X0 - 4);
      const [px, pz] = along(x, 0.8 + rnd());
      seaweed(px, pz);
    }
  boot(...along(-18.6, 0.3), 0.8);
  boot(...along(19.4, 0.6), 2.2);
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
  dock(b, rnd);
  canalOut(b, t, h);
}
