// MIDWINTER LIGHTS furniture (3 Dec): the limited wall piece 'midwinter_lantern_string' as a hand-made chunky model (CH1-CH8: fat parts, rounded,
// 3 tones, no black). A sagging cord between two brass hooks, five round paper-style lanterns in crimson / gold / forest (a cap, a glowing core,
// a foot tassel), a pine sprig with two berries at each hook and a dab of snow on every cap. Fires have light 0: the event piece never adds a
// point light, so the tavern's light rig stays as it is.
import type { PaletteName } from '@pixel-hotel/shared';
import { brass, cy, fire, glow, ring, rod, type Build } from './common.ts';
import { lanternPost, rb, sph } from './chunky.ts';
import { disc, dot, ex } from './chunky2.ts';
import { matLook } from '../kit.ts';

const WALL = -0.06;
const HOOK_Y = 1.38;
const SAG = 0.34;

/** Height of the cord at x in -half..half (a parabola: the hooks at HOOK_Y, the middle SAG lower). */
const cordY = (x: number, half: number): number => HOOK_Y - SAG * (1 - (x / half) ** 2);

function lantern(g: Parameters<Build>[0], x: number, y: number, body: PaletteName): void {
  const z = WALL + 0.16;
  rod(g, [x, y, z], [x, y - 0.07, z], 0.012, 'night', 5);
  rb(g, 0.15, 0.05, 0.15, brass(), x, y - 0.1, z, 0.02); // cap
  sph(g, 0.115, matLook(body, { rough: 0.3, opacity: 0.9, glow: 0.5 }), x, y - 0.24, z).scale.set(1, 1.15, 1); // paper shell
  sph(g, 0.06, glow('butter', 1.4), x, y - 0.24, z);
  fire(g, x, y - 0.24, z, 0.06, 0, 3);
  rb(g, 0.12, 0.04, 0.12, brass(), x, y - 0.4, z, 0.02); // foot
  cy(g, 0.012, 0.03, 0.1, 'cream', x, y - 0.5, z, 5); // tassel
  dot(g, 0.04, 'white', x, y - 0.075, z + 0.02); // snow on the cap
}

function sprig(g: Parameters<Build>[0], x: number, y: number, s: number): void {
  const z = WALL + 0.1;
  for (const a of [-0.9, -0.3, 0.3, 0.9]) {
    const leaf = sph(g, 0.07, 'forest', x + Math.sin(a) * 0.1 * s, y - Math.abs(a) * 0.06, z + 0.01);
    leaf.scale.set(1, 0.55, 0.7);
    leaf.rotation.z = -a * 0.9;
  }
  dot(g, 0.035, 'crimson', x + 0.03 * s, y - 0.06, z + 0.06);
  dot(g, 0.03, 'crimson', x - 0.04 * s, y - 0.05, z + 0.06);
}

function lanternString(g: Parameters<Build>[0], w: number): void {
  const half = w * 0.44;
  for (const s of [-1, 1]) {
    rb(g, 0.1, 0.1, 0.07, brass(), s * half, HOOK_Y - 0.05, WALL + 0.035, 0.03); // hook plate
    sph(g, 0.05, brass(), s * half, HOOK_Y, WALL + 0.09);
    sprig(g, s * (half - 0.14), HOOK_Y - 0.04, s);
  }
  const N = 14;
  for (let i = 0; i < N; i++) {
    const x0 = -half + (2 * half * i) / N;
    const x1 = -half + (2 * half * (i + 1)) / N;
    rod(g, [x0, cordY(x0, half), WALL + 0.1], [x1, cordY(x1, half), WALL + 0.1], 0.025, 'walnut', 5);
  }
  const lamps: [number, PaletteName][] = [[-0.75, 'crimson'], [-0.38, 'gold'], [0, 'forest'], [0.38, 'gold'], [0.75, 'crimson']];
  for (const [f, c] of lamps) {
    const x = f * half;
    lantern(g, x, cordY(x, half), c);
  }
}

/** ICONS R12: the Midwinter lantern post = the lantern post (was a cyan-tinted copy) + snow on the roof and post cap, a fat crimson
 *  bow on the post with gold tails. */
function midwinterLanternPost(base: Parameters<Build>[0]): void {
  const g = lanternPost(base);
  sph(g, 0.24, 'white', 0, 2.2, 0.4).scale.set(1, 0.32, 1);
  sph(g, 0.17, 'white', 0, 2.47, 0).scale.set(1, 0.4, 1);
  for (const s of [-1, 1]) {
    const loop = sph(g, 0.12, 'crimson', s * 0.13, 1.42, 0.1);
    loop.scale.set(1.1, 0.75, 0.5);
    rod(g, [s * 0.04, 1.38, 0.1], [s * 0.12, 1.16, 0.12], 0.035, 'gold', 5);
  }
  dot(g, 0.06, 'red', 0, 1.42, 0.13);
}

/** Wren's snowberries. Three pale berries against spruce, a turned pot and a single brass hoop. */
function snowberryPot(g: Parameters<Build>[0]): void {
  // A low bowl keeps the far guest visible. Leave daylight between the three snowberries.
  cy(g, 0.123, 0.109, 0.04, 'oak', 0, 0, 0, 12);
  cy(g, 0.149, 0.116, 0.124, 'tan', 0, 0.027, 0, 12);
  ring(g, 0.136, 0.019, matLook('gold', { rough: 0.55, metal: 0.4 }), 0, 0.104, 0, 12);
  cy(g, 0.163, 0.157, 0.054, 'oak', 0, 0.138, 0, 12);
  disc(g, 0.027, 0.016, 'steel', 0, 0.103, 0.155, 8);
  sph(g, 0.125, 'pine', 0, 0.21, 0).scale.y = 0.72;
  for (const s of [-1, 1]) {
    const leaf = sph(g, 0.064, 'forest', s * 0.113, 0.228, 0.018);
    leaf.scale.set(1.72, 0.62, 1.05);
    leaf.rotation.z = s * 0.36;
    const tip = dot(g, 0.059, 'pine', 0, 0.231, s * 0.101);
    tip.scale.set(1.02, 0.65, 1.63);
    tip.rotation.x = -s * 0.34;
    sph(g, 0.068, 'white', 0.049 + s * 0.08, 0.302, 0.049 - s * 0.08);
  }
  sph(g, 0.079, 'white', -0.035, 0.349, -0.035);
}

/** Wren's three hanging fir tips, tied with a madder bow and the pot's pale berries. */
function pineSprigs(g: Parameters<Build>[0]): void {
  rb(g, 0.145, 0.135, 0.118, 'walnut', 0, 1.235, WALL + 0.059, 0.03);
  rod(g, [0, 1.325, 0.035], [0, 0.87, 0.035], 0.035, 'oak', 7);
  const tip: [number, number][] = [[0, 0], [0.128, -0.212], [0.07, -0.195], [0.142, -0.354],
    [0.068, -0.335], [0.113, -0.48], [0.047, -0.451], [0, -0.61], [-0.047, -0.451],
    [-0.113, -0.48], [-0.068, -0.335], [-0.142, -0.354], [-0.07, -0.195], [-0.128, -0.212]];
  for (const s of [-1, 1]) {
    const branch = ex(g, tip, 0.084, 'pine', s * 0.018, 1.235, -0.036, 0.012);
    branch.rotation.z = s * 0.55;
    branch.scale.y = 0.91;
    const loop = sph(g, 0.106, 'crimson', s * 0.122, 1.213, 0.105);
    loop.scale.set(1.25, 0.78, 0.58);
    loop.rotation.z = s * 0.32;
    dot(g, 0.056, 'cream', s * 0.084, 1.07, 0.147);
  }
  ex(g, tip, 0.074, 'forest', 0, 1.237, 0.039, 0.012);
  dot(g, 0.081, 'crimson', 0, 1.202, 0.134);
  dot(g, 0.063, 'cream', 0, 0.988, 0.138);
}

/** Midwinter event furniture by type id. */
export const MIDWINTER_MODELS: Record<string, Build> = {
  midwinter_pine_sprigs: pineSprigs,
  midwinter_snowberry_pot: snowberryPot,
  midwinter_lantern_string: lanternString,
  midwinter_lantern_post: midwinterLanternPost,
};
