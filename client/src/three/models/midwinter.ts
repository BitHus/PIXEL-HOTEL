// MIDWINTER LIGHTS furniture (3 Dec): the limited wall piece 'midwinter_lantern_string' as a hand-made chunky model (CH1-CH8: fat parts, rounded,
// 3 tones, no black). A sagging cord between two brass hooks, five round paper-style lanterns in crimson / gold / forest (a cap, a glowing core,
// a foot tassel), a pine sprig with two berries at each hook and a dab of snow on every cap. Fires have light 0: the event piece never adds a
// point light, so the tavern's light rig stays as it is.
import type { PaletteName } from '@pixel-hotel/shared';
import { brass, cy, fire, glow, ring, rod, type Build } from './common.ts';
import { lanternPost, rb, sph } from './chunky.ts';
import { disc, dot } from './chunky2.ts';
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
  cy(g, 0.235, 0.207, 0.078, 'walnut', 0, 0, 0, 12);
  cy(g, 0.296, 0.212, 0.33, 'tan', 0, 0.06, 0, 12);
  ring(g, 0.262, 0.034, matLook('gold', { rough: 0.55, metal: 0.4 }), 0, 0.245, 0, 12);
  cy(g, 0.327, 0.313, 0.095, 'oak', 0, 0.351, 0, 12);
  disc(g, 0.054, 0.031, 'steel', 0, 0.248, 0.295, 8);
  sph(g, 0.234, 'pine', 0, 0.51, 0).scale.y = 0.84;
  for (const s of [-1, 1]) {
    const leaf = sph(g, 0.124, 'forest', s * 0.216, 0.561, 0.036);
    leaf.scale.set(1.72, 0.62, 1.05);
    leaf.rotation.z = s * 0.44;
    const tip = dot(g, 0.116, 'pine', 0.01, 0.58, s * 0.195);
    tip.scale.set(1.02, 0.65, 1.63);
    tip.rotation.x = -s * 0.4;
    sph(g, 0.115, 'cream', 0.09 + s * 0.128, 0.712, 0.09 - s * 0.128);
  }
  sph(g, 0.137, 'cream', -0.07, 0.8, -0.07);
}

/** Midwinter event furniture by type id. */
export const MIDWINTER_MODELS: Record<string, Build> = {
  midwinter_snowberry_pot: snowberryPot,
  midwinter_lantern_string: lanternString,
  midwinter_lantern_post: midwinterLanternPost,
};
