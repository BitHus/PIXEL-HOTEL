// South Beach style pass (17 Dec): the town behind the dunes and a fishing-cove prop rhythm, so the shore reads as part of the same
// world as the castle square and the park (one ground plate, chunky stone walls, red roofs, round leafy trees, warm lanterns).
// Look only: everything here bakes into the shore mesh (no extra draw calls) and stays outside the walkable sand (beachMove.ts).
import type { Group } from 'three';
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { ball, box, cyl, mat } from '../kit.ts';

type Part = (x: number, y: number, z: number) => Group;

/** A round leafy tree like the park's (trunk + three crown blobs), built from plain kit parts so it bakes. */
function tree(p: Group, x: number, z: number, s: number, snow: boolean, tone: number) {
  cyl(p, 0.13 * s, 0.2 * s, 1 * s, 'walnut', x, 0, z, 7);
  const leaf: PaletteName = snow ? 'silver' : tone % 2 ? 'forest' : 'green';
  ball(p, 0.62 * s, leaf, x, 1.45 * s, z, 1);
  ball(p, 0.45 * s, snow ? 'white' : 'forest', x + 0.38 * s, 1.2 * s, z + 0.2 * s, 1);
  ball(p, 0.42 * s, snow ? 'white' : tone % 3 ? 'lime' : 'green', x - 0.3 * s, 1.85 * s, z - 0.1 * s, 1);
}

/** A cottage with a timber frame and a pitched roof, facing the beach (+z). */
function cottage(part: Part, x: number, z: number, w: number, roof: PaletteName, snow: boolean) {
  const g = part(x, 0, z);
  box(g, w, 1.55, 1.7, 'cream', 0, 0, 0, 0);
  box(g, w + 0.1, 0.32, 1.8, 'walnut', 0, 0, 0, 0);
  for (const dx of [-w / 2 + 0.08, w / 2 - 0.08]) box(g, 0.14, 1.55, 1.78, 'walnut', dx, 0, 0, 0);
  box(g, w, 0.12, 1.78, 'walnut', 0, 1.0, 0, 0);
  box(g, 0.55, 0.85, 0.06, 'oak', -w / 4, 0.02, 0.86, 0);
  for (const dx of [w / 5, w / 5 + 0.5]) box(g, 0.32, 0.36, 0.06, 'butter', dx - 0.2, 0.55, 0.86, 0);
  for (const side of [-1, 1]) {
    const slope = box(g, w + 0.35, 0.16, 1.3, roof, 0, 1.55, side * 0.5, 0);
    slope.rotation.x = side * 0.72;
    slope.position.y = 1.95;
    if (snow) {
      const cap = box(g, w + 0.4, 0.08, 1.0, 'white', 0, 1.55, side * 0.45, 0);
      cap.rotation.x = side * 0.72;
      cap.position.y = 2.1;
    }
  }
  box(g, w + 0.38, 0.14, 0.2, snow ? 'white' : 'walnut', 0, 2.35, 0, 0);
  box(g, 0.34, 0.7, 0.34, 'clay', w / 4, 1.9, -0.3, 0);
}

/** A round tower with a cone roof and a pennant. */
function tower(p: Group, x: number, z: number, h: number, snow: boolean) {
  cyl(p, 1.25, 1.35, h, 'slate', x, 0, z, 10);
  cyl(p, 1.4, 1.4, 0.3, 'steel', x, h, z, 10);
  cyl(p, 0.02, 1.55, 1.9, 'crimson', x, h + 0.3, z, 10);
  if (snow) cyl(p, 0.02, 0.95, 1.15, 'white', x, h + 1.05, z, 10);
  cyl(p, 0.04, 0.04, 0.7, 'walnut', x, h + 2.1, z, 5);
  box(p, 0.5, 0.28, 0.04, 'gold', x + 0.27, h + 2.45, z, 0);
  box(p, 0.3, 0.55, 0.08, 'ink', x, h * 0.55, z + 1.3, 0);
}

/** The town's south wall with its gate over the return road, cottages and trees on the green between it and the dunes. */
function town(shore: Group, part: Part, snow: boolean) {
  // One ground plate north of the dunes (the sea only shows past the beach and the headlands).
  box(shore, 100, 0.6, 46, snow ? 'white' : 'green', 0, -0.6, -33, 0);
  box(shore, 3.1, 0.04, 9.6, snow ? 'silver' : 'sand', 0, 0, -15.6, 0);
  const wallZ = -21;
  // BIG-BEACH-2: the east run goes on to x 32 and ends in a corner tower, so the coast walk's camera never sees a bare cut wall end.
  for (const [a, b] of [[-26, -2.4], [2.4, 32]] as const) {
    const w = b - a;
    box(shore, w, 2.0, 0.9, 'slate', (a + b) / 2, 0, wallZ, 0);
    box(shore, w, 0.22, 1.0, 'steel', (a + b) / 2, 2.0, wallZ, 0);
    // BIG-BEACH-2 (19 Dec): the face reads as built stone, not a flat grey band, when only its lower part is in view: two darker
    // course lines, a buttress every few steps and an arrow slit between them.
    for (const y of [0.62, 1.32]) box(shore, w, 0.06, 0.04, 'outline', (a + b) / 2, y, wallZ + 0.47, 0);
    for (let x = a + 1.6; x < b - 0.8; x += 3.4) {
      box(shore, 0.55, 1.9, 0.32, 'steel', x, 0, wallZ + 0.58, 0);
      box(shore, 0.14, 0.55, 0.05, 'ink', x + 1.7, 0.85, wallZ + 0.47, 0);
    }
    for (let x = a + 0.4; x < b - 0.2; x += 1.05) box(shore, 0.55, 0.45, 1.0, snow ? 'white' : 'steel', x, 2.22, wallZ, 0);
  }
  // Gatehouse straight up the road.
  box(shore, 4.2, 2.9, 1.6, 'slate', 0, 0, wallZ, 0);
  box(shore, 4.4, 0.22, 1.7, 'steel', 0, 2.9, wallZ, 0);
  for (const x of [-1.8, -0.6, 0.6, 1.8]) box(shore, 0.55, 0.45, 1.7, snow ? 'white' : 'steel', x, 3.12, wallZ, 0);
  box(shore, 1.6, 1.9, 0.1, 'walnut', 0, 0, wallZ + 0.82, 0);
  box(shore, 1.3, 1.7, 0.1, 'outline', 0, 0, wallZ + 0.86, 0);
  box(shore, 1.0, 0.55, 0.08, 'crimson', 0, 2.15, wallZ + 0.86, 0);
  box(shore, 0.4, 0.24, 0.06, 'gold', 0, 2.3, wallZ + 0.9, 0);
  for (const x of [-7, 7, -18, 18, 32]) tower(shore, x, wallZ, 2.9, snow);
  // Cottages on the green, between the dunes and the wall, off the road.
  cottage(part, -11.5, -17, 2.6, 'rust', snow);
  cottage(part, -5.4, -17.6, 2.2, 'crimson', snow);
  cottage(part, 5.2, -17.4, 2.4, 'crimson', snow);
  cottage(part, 11.8, -17, 2.7, 'rust', snow);
  for (const [x, z, s, k] of [[-8.5, -16.2, 1.05, 0], [-2.4, -16.8, 0.85, 1], [2.6, -16.6, 0.9, 2], [8.6, -16.3, 1.1, 3],
    [-15, -16.4, 1.2, 1], [15.2, -16.6, 1.15, 0], [-21, -17.5, 1.3, 2], [21.5, -17.2, 1.25, 1], [-3.2, -12.6, 1, 3], [3.4, -12.8, 1.1, 0]] as const) {
    tree(shore, x, z, s, snow, k);
  }
}

/** Small fishing-cove props along the edges: lanterns at the pier root, crates and a barrel, an upturned rowboat, a net rack, dune grass. */
function cove(shore: Group, part: Part, snow: boolean) {
  // Lanterns on the first pier piles (glow parts bake into the shared glow mesh).
  for (const x of [-4.94, -3.06]) {
    cyl(shore, 0.05, 0.05, 0.75, 'walnut', x, 0.5, 6.36, 5);
    cyl(shore, 0.13, 0.11, 0.26, mat('gold', 1.3), x, 1.2, 6.36, 6);
    cyl(shore, 0.02, 0.18, 0.14, 'night', x, 1.46, 6.36, 6);
  }
  // Crates and a barrel by the west pier root, a lobster pot and rope coil to the east (all on the wet sand past the surf line).
  box(shore, 0.62, 0.55, 0.62, 'oak', -6.1, -0.04, 6.0);
  box(shore, 0.64, 0.08, 0.64, 'walnut', -6.1, 0.39, 6.0, 0);
  box(shore, 0.48, 0.42, 0.48, 'tan', -6.0, 0.51, 5.98);
  cyl(shore, 0.3, 0.27, 0.72, 'oak', -6.85, -0.04, 6.05, 9);
  for (const y of [0.1, 0.5]) cyl(shore, 0.31, 0.31, 0.06, 'dusk', -6.85, y, 6.05, 9);
  cyl(shore, 0.32, 0.36, 0.5, 'tan', -2.1, -0.04, 6.0, 8);
  for (const y of [0.08, 0.26]) cyl(shore, 0.345, 0.345, 0.03, 'walnut', -2.1, y, 6.0, 8);
  cyl(shore, 0.12, 0.12, 0.03, 'outline', -2.1, 0.455, 6.0, 8);
  cyl(shore, 0.26, 0.28, 0.12, 'sand', -1.45, -0.03, 6.1, 9);
  cyl(shore, 0.12, 0.12, 0.14, 'oak', -1.45, -0.02, 6.1, 7);
  // An upturned rowboat drawn up on the east sand, past the finds.
  const boat = part(10.6, 0, 6.45);
  boat.rotation.y = -0.35;
  box(boat, 2.3, 0.42, 0.95, 'oak', 0, -0.05, 0, 0);
  box(boat, 2.0, 0.12, 0.8, snow ? 'white' : 'rust', 0, 0.37, 0, 0);
  box(boat, 2.36, 0.08, 1.0, 'walnut', 0, 0.05, 0, 0);
  box(boat, 0.5, 0.32, 0.62, 'oak', 1.3, -0.02, 0, 0).rotation.y = 0.78;
  box(boat, 1.7, 0.06, 0.1, 'walnut', 0.2, 0.02, 0.75, 0).rotation.y = 0.2;
  // A net drying rack between the west headland and the sand.
  for (const z of [-2.2, -0.2]) cyl(shore, 0.07, 0.08, 1.45, 'walnut', -12.05, 0, z, 6);
  box(shore, 0.08, 0.08, 2.3, 'walnut', -12.05, 1.38, -1.2, 0);
  for (let i = 0; i < 4; i++) box(shore, 0.03, 1.0 - i * 0.06, 0.05, 'tan', -12.05, 0.36 + i * 0.03, -1.95 + i * 0.5, 0);
  for (let i = 0; i < 3; i++) box(shore, 0.03, 0.04, 1.9, 'tan', -12.05, 0.6 + i * 0.28, -1.2, 0);
  cyl(shore, 0.18, 0.2, 0.1, 'orange', -12.05, 0.5, -0.4, 7);
  // Break up the big sand without clutter (all flat, under the feet): two wavy tide lines with wrack along the upper one,
  // backwash runnels in the wet strip, wind ripples on the dry sand and a few pebble clusters at the edges.
  for (const [base, amp, colour] of [[4.05, 0.16, 'sand'], [3.25, 0.22, 'sand']] as const) {
    for (let x = -11.4; x < 11.4; x += 0.42) {
      if (x > -4.9 && x < -3.1) continue;
      const z = base + amp * Math.sin(x * 0.7) + 0.06 * Math.sin(x * 2.3);
      const slope = Math.atan(amp * 0.7 * Math.cos(x * 0.7));
      box(shore, 0.44, 0.006, 0.05, colour, x + 0.21, 0, z, 0).rotation.y = -slope;
    }
  }
  for (let x = -10.8; x < 11; x += 1.35) {
    if (x > -5.4 && x < -2.6) continue;
    const z = 4.05 + 0.16 * Math.sin(x * 0.7) - 0.05;
    box(shore, 0.18, 0.012, 0.03, x % 2 > 0 ? 'forest' : 'pine', x, 0, z, 0).rotation.y = x;
    box(shore, 0.1, 0.012, 0.025, 'walnut', x + 0.16, 0, z + 0.04, 0).rotation.y = -x;
  }
  for (let x = -11.2; x < 11.5; x += 0.9) {
    if (x > -5.2 && x < -2.8) continue;
    box(shore, 0.03, 0.004, 0.5 + 0.2 * Math.sin(x * 3), 'tan', x + 0.3 * Math.sin(x), -0.04, 5.85, 0).rotation.y = 0.15 * Math.sin(x * 5);
  }
  if (!snow) {
    for (const [x, z] of [[-9.4, -3.2], [-6.5, 0.6], [-1.6, -2.4], [2.4, 0.4], [8.6, -0.2], [10.4, 2.2], [-10.6, 1.9], [5.2, 2.5]] as const) {
      for (let i = 0; i < 3; i++) box(shore, 0.62 - i * 0.12, 0.006, 0.035, 'sand', x + i * 0.05, 0, z + i * 0.17, 0).rotation.y = 0.25;
    }
  }
  for (const [x, z, n] of [[-11.2, 2.4, 3], [11.1, 1.3, 3], [-10.9, -4.9, 2], [10.9, -4.4, 3], [-5.4, 5.75, 2], [-2.5, 5.7, 2]] as const) {
    for (let i = 0; i < n; i++) {
      const p = ball(shore, 0.09 + 0.04 * ((i * 7) % 3), i % 2 ? 'steel' : 'slate', x + i * 0.2 - 0.2, 0.02, z + (i % 2) * 0.14, 1);
      p.scale.y = 0.6;
    }
  }
  // Dune grass tufts along the foot of the dunes and at the headland corners (outside the walkable sand).
  const tufts: [number, number][] = [];
  for (let i = 0; i < 18; i++) tufts.push([-11 + i * 1.3 + Math.sin(i * 2.3) * 0.3, -5.95 - (i % 3) * 0.12]);
  for (const s of [-1, 1]) for (const z of [-4.6, -3.1, 1.4, 3.8]) tufts.push([s * (11.95 + (z > 0 ? 0.1 : 0.25)), z]);
  for (const [i, [x, z]] of tufts.entries()) {
    if (Math.abs(x) < 1.9 || (x > 11.6 && z > 0)) continue; // the boardwalk, and the way onto the coast walk (BIG-BEACH-2)
    for (let b = -1; b <= 1; b++) {
      const blade = cyl(shore, 0, 0.055, 0.42 + ((i + b) % 3) * 0.1, snow ? (b ? 'silver' : 'white') : b ? 'green' : 'lime', x + b * 0.09, 0, z + (b % 2) * 0.05, 4);
      blade.rotation.z = b * 0.3;
    }
  }
}

export function dressBeach(shore: Group, part: Part, snow: boolean) {
  town(shore, part, snow);
  cove(shore, part, snow);
}

/** Day and night light for the beach, the same values as the stage's outdoor rig (core/stage.ts setNight), so the trip never jumps. */
export function beachLight(scene: THREE.Scene, sun: THREE.DirectionalLight, hemi: THREE.HemisphereLight, lamps: THREE.PointLight[], night: boolean, exposure = night ? 1.25 : 1) {
  // LOOK 18 DEC (M5): the beach follows the town's clock, not the stage's own toggle, so the renderer may still run the other look's exposure;
  // scale the lights so the picture is the same as with the matching exposure (stage.ts: night 1.25, day 1).
  const k = (night ? 1.25 : 1) / exposure;
  scene.background = new THREE.Color(night ? '#141a33' : '#8fc9ee');
  hemi.color.set(night ? '#6f7fc4' : '#fff4e0');
  hemi.groundColor.set(night ? '#2a1a24' : '#8a6a4a');
  hemi.intensity = (night ? 1.5 : 1.7) * k;
  sun.color.set(night ? '#8ea4ff' : '#ffe9c2');
  sun.intensity = (night ? 1.1 : 2.4) * k;
  for (const l of lamps) l.intensity = (night ? 9 : 0) * k;
}
