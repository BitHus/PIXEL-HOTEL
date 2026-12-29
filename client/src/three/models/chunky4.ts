// 3D furniture ROUND 4 (artist 2 Dec, docs/ART-FURNITURE-3D.md): the wall pieces and the last thin old builds (banners, lanterns,
// chandeliers, fish, net, bat fan; lollipop lamp, gumball chair, skull trophy, planter, bale, mimic). Same rules CH1-CH8:
// fat parts (>= 0.12 structure), rounded, 3 tones, no black, ids / footprints / fire spots / seat height unchanged.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { buildFish3d } from '../game/catchShow3d.ts';
import { ball } from './boneCraft.ts';
import { Craft } from './craft.ts';
import { pearlBall } from './shine.ts';
import { skullOn } from './skull.ts';
import { brass, bx, cy, fire, glass, glow, iron, ring, rod, type Build } from './common.ts';
import { rb, sph } from './chunky.ts';
import { cyX, dot, ex } from './chunky2.ts';
import { gumballChairCraft, lollipopLampCraft } from './setSweets.ts';
import { stonePlanterCraft } from './stageCraft.ts';

const WALL = -0.06; // the wall plane (models/wall.ts W)

/** A hanging cloth banner: fat dark pole with brass knobs, a chunky tapered cloth with a pointed tail, a gold border and a plain stripe. */
function banner(g: THREE.Group, w: number, cloth: PaletteName, trim: PaletteName, stripes: 'upright' | 'bars'): void {
  const hw = Math.min(0.4, w * 0.4);
  cyX(g, 0.04, hw * 2 + 0.1, 'walnut', 0, 1.62, WALL + 0.08, 6);
  for (const s of [-1, 1]) sph(g, 0.06, brass(), s * (hw + 0.05), 1.62, WALL + 0.08);
  ex(g, [[-hw, 1.56], [hw, 1.56], [hw, 0.34], [0, 0.12], [-hw, 0.34]], 0.05, cloth, 0, 0, WALL + 0.03, 0.02);
  rb(g, hw * 2 + 0.04, 0.09, 0.05, trim, 0, 1.44, WALL + 0.1, 0.03);
  rb(g, hw * 2 + 0.04, 0.07, 0.05, trim, 0, 0.5, WALL + 0.1, 0.025);
  // Plain stripes only (owner: no emblems): one broad upright stripe, or three thin bars.
  if (stripes === 'upright') rb(g, hw * 0.42, 0.86, 0.04, trim, 0, 0.56, WALL + 0.09, 0.015);
  else for (const y of [0.78, 0.96, 1.14]) rb(g, hw * 2 + 0.02, 0.06, 0.04, trim, 0, y, WALL + 0.09, 0.015);
}

/** Brass wall lantern: a fat bracket plate, a thick arm, a glass box with a lit flame and a cap. */
function brassWallLantern(g: THREE.Group): void {
  rb(g, 0.2, 0.42, 0.07, brass(), 0, 0.62, WALL + 0.035, 0.03);
  rod(g, [0, 0.84, WALL + 0.06], [0, 0.84, 0.16], 0.04, brass(), 6);
  rb(g, 0.32, 0.07, 0.32, brass(), 0, 0.58, 0.16, 0.03);
  rb(g, 0.26, 0.3, 0.26, glass('butter', 0.5), 0, 0.64, 0.16, 0.05);
  sph(g, 0.09, glow('butter', 1.5), 0, 0.78, 0.16);
  fire(g, 0, 0.77, 0.16, 0.08, 1.8, 3.2);
  // ICONS R12: walnut corner bars, a pointed brass roof and a ring on top, so the box reads as a LANTERN (it was a yellow cube at 32 px).
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(g, 0.05, 0.32, 0.05, 'walnut', sx * 0.13, 0.63, 0.16 + sz * 0.13, 0.012);
  rb(g, 0.34, 0.06, 0.34, brass(), 0, 0.93, 0.16, 0.025);
  cy(g, 0.04, 0.27, 0.2, brass(), 0, 0.98, 0.16, 4).rotation.y = Math.PI / 4;
  ring(g, 0.06, 0.022, brass(), 0, 1.22, 0.16, 8).rotation.x = 0;
}

/** Mounted fish: a stripe pike of the fish book (the fish it is crafted with), its far flank sunk into an oak plaque; a plain brass tag. */
export const MOUNTED_FISH = 'stripe_pike';
const MOUNTED_LONG = 1.2;
function mountedFish(g: THREE.Group, w: number): void {
  rb(g, w * 0.94, 0.54, 0.09, 'oak', 0, 0.86, WALL + 0.045, 0.04);
  rb(g, w * 0.84, 0.42, 0.05, 'walnut', 0, 0.92, WALL + 0.1, 0.03);
  const fish = buildFish3d(MOUNTED_FISH, []);
  for (const o of fish.children) o.rotation.z = 0;
  const box = new THREE.Box3().setFromObject(fish, true);
  const mid = box.getCenter(new THREE.Vector3());
  const k = MOUNTED_LONG / (box.max.x - box.min.x);
  fish.scale.setScalar(k);
  fish.position.set(-mid.x * k, 1.13 - mid.y * k, WALL + 0.14 - mid.z * k);
  // The bake frees what it is given: the fish's own shape is everybody's.
  fish.traverse((o) => o instanceof THREE.Mesh && (o.geometry = o.geometry.clone()));
  g.add(fish);
  rb(g, 0.3, 0.07, 0.03, brass(), 0, 0.875, WALL + 0.1, 0.015);
}

/** Bat wing fan: two fat leathery wings of chunky vanes on a dusk boss, a brass nub. */
function batWingFan(g: THREE.Group, w: number): void {
  const cyy = 0.92;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const a = 0.1 + i * 0.5;
    const len = w * 0.46 - i * 0.06;
    const vane = rb(g, len, 0.22, 0.07, i % 2 ? 'plum' : 'orchid', 0, 0, 0, 0.04);
    vane.rotation.z = s * a;
    vane.position.set(s * Math.cos(a) * len * 0.5, cyy + Math.sin(a) * len * 0.5, WALL + 0.07 + i * 0.012);
  }
  sph(g, 0.15, 'dusk', 0, cyy, WALL + 0.12);
  sph(g, 0.07, brass(), 0, cyy, WALL + 0.26);
}

/** Fishing net: an oak pole, a hanging net as a thick diamond mesh (fat ropes), three red floats and an orange star. */
function fishingNet(g: THREE.Group, w: number): void {
  cyX(g, 0.045, w * 0.95, 'oak', 0, 1.5, WALL + 0.08, 6);
  const top = 1.44, bot = 0.34;
  for (let i = 0; i < 5; i++) {
    const x = -w * 0.38 + (i * w * 0.76) / 4;
    rod(g, [x, top, WALL + 0.07], [x * 0.8, bot + Math.abs(i - 2) * 0.1, WALL + 0.09], 0.025, 'sand', 5);
  }
  for (let j = 0; j < 4; j++) {
    const y = top - 0.22 - j * 0.28;
    const x0 = w * (0.38 - j * 0.04);
    rod(g, [-x0, y, WALL + 0.1], [x0, y - 0.06, WALL + 0.1], 0.025, 'tan', 5);
  }
  for (const [x, y] of [[-0.38, 0.86], [0.2, 0.62], [0.42, 1.06]] as const) sph(g, 0.1, 'red', x, y, WALL + 0.17);
  const star = sph(g, 0.1, 'orange', -0.04, 1.02, WALL + 0.17);
  star.scale.z = 0.6;
}

/** Iron chandelier: a thick arm, a fat iron ring, four fat candles on brass dishes. */
function ironChandelier(g: THREE.Group, w: number): void {
  rb(g, 0.14, 0.34, 0.09, iron('dusk'), 0, 1.3, WALL + 0.045, 0.04);
  rod(g, [0, 1.52, WALL + 0.06], [0, 1.58, 0.36], 0.045, iron('dusk'), 6);
  for (const s of [-1, 1]) rod(g, [0, 1.58, 0.36], [s * 0.32, 1.16, 0.36], 0.025, iron('dusk'), 5);
  rod(g, [0, 1.58, 0.36], [0, 1.16, 0.36], 0.025, iron('dusk'), 5);
  ring(g, w * 0.3, 0.06, iron('slate'), 0, 1.1, 0.36, 14);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(a) * w * 0.3;
    const z = 0.36 + Math.sin(a) * w * 0.3 * 0.7;
    cy(g, 0.09, 0.06, 0.06, brass(), x, 1.1, z, 8);
    cy(g, 0.055, 0.055, 0.16, 'cream', x, 1.16, z, 8);
    sph(g, 0.045, glow('butter', 1.5), x, 1.36, z);
    if (i === 0) fire(g, x, 1.38, z, 0.06, 2.2, 3.5);
  }
}

/** Pearl chandelier: a brass arm, a fat rose shell dome, a thick brass ring and 6 big pearls. */
function pearlChandelier(g: THREE.Group): void {
  rb(g, 0.12, 0.3, 0.08, brass(), 0, 1.4, WALL + 0.04, 0.03);
  rod(g, [0, 1.56, WALL + 0.06], [0, 1.58, 0.32], 0.04, brass(), 6);
  rod(g, [0, 1.58, 0.32], [0, 1.4, 0.32], 0.025, brass(), 6);
  sph(g, 0.27, 'rose', 0, 1.26, 0.32).scale.set(1, 0.6, 1);
  ring(g, 0.27, 0.05, brass(), 0, 1.2, 0.32, 14);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * 0.27, y = 1.0 - (i % 2) * 0.1, z = 0.32 + Math.sin(a) * 0.27;
    rod(g, [x, 1.19, z], [x, y, z], 0.012, brass(), 3); // every pearl hangs on its own thread
    pearlBall(g, 0.078, x, y, z, 12);
  }
  sph(g, 0.1, glow('white', 1.2), 0, 1.06, 0.32);
  fire(g, 0, 1.08, 0.32, 0.05, 1.8, 3.5);
}

/** Skull trophy: a fat slate plinth with a steel cap, a big skull with two thick horns. */
function skullTrophy(g: THREE.Group): void {
  // 27 Dec: the shared skull (models/skull.ts), the plinth in dressed stone under a steel cap; the horns sweep out, then up.
  const c = new Craft();
  c.board(0.58, 0.32, 0.58, 'field', 0, 0, 0, { edge: 0.035 });
  c.board(0.66, 0.09, 0.66, 'setIron', 0, 0.31, 0, { edge: 0.024 });
  skullOn(c, 0, 0.395, 0.02, 0.25, 'big');
  for (const s of [-1, 1]) {
    const hp: [number, number, number][] = [[s * 0.18, 0.76, 0], [s * 0.33, 0.79, 0.02], [s * 0.43, 0.9, 0.02], [s * 0.45, 1.07, -0.02]];
    hp.slice(1).forEach((p, i) => { c.tube([hp[i]!, p], 0.07 - i * 0.017, i === 2 ? 'reedPale' : 'reedGrey', 7); ball(c, ...p, 0.07 - i * 0.017, i === 2 ? 'reedPale' : 'reedGrey'); });
  }
  c.finish(g);
}

/** Stone planter: a fat slate tub with a steel rim, soil and a round bush with butter flowers. */

/** Mimic chest: a fat oak chest with brass straps, a wide open lid, a red mouth with big teeth and glowing eyes. */
function mimicChest(g: THREE.Group): void {
  rb(g, 0.82, 0.5, 0.62, 'oak', 0, 0, 0, 0.08);
  const lid = rb(g, 0.84, 0.26, 0.64, 'oak', 0, 0, 0, 0.1);
  lid.rotation.x = -0.5;
  lid.position.set(0, 0.7, -0.12);
  for (const x of [-0.3, 0.3]) rb(g, 0.1, 0.52, 0.64, brass(), x, 0, 0, 0.03);
  rb(g, 0.74, 0.1, 0.52, 'red', 0, 0.46, 0, 0.04);
  for (let i = 0; i < 5; i++) {
    const t = cy(g, 0, 0.06, 0.13, 'cream', -0.28 + i * 0.14, 0.5, 0.27, 5);
    t.rotation.x = Math.PI;
    t.position.y = 0.55;
  }
  const tongue = rb(g, 0.22, 0.06, 0.36, 'rose', 0.05, 0.46, 0.34, 0.03);
  tongue.rotation.x = 0.5;
  for (const s of [-1, 1]) sph(g, 0.065, glow('butter', 1.4), s * 0.16, 0.74, 0.16);
}

/** Round 4 (2 Dec): the rebuilt pieces by furniture type id. */
export const CHUNKY4_MODELS: Record<string, Build> = {
  kings_banner: (g, w) => banner(g, w, 'plum', 'gold', 'upright'),
  midwinter_banner: (g, w) => banner(g, w, 'navy', 'white', 'bars'),
  brass_wall_lantern: brassWallLantern,
  mounted_fish: (g, w) => mountedFish(g, w),
  bat_wing_fan: (g, w) => batWingFan(g, w),
  fishing_net: (g, w) => fishingNet(g, w),
  iron_chandelier: (g, w) => ironChandelier(g, w),
  pearl_chandelier: pearlChandelier,
  lollipop_lamp: lollipopLampCraft,
  gumball_chair: gumballChairCraft,
  skull_trophy: skullTrophy,
  stone_planter: (g) => stonePlanterCraft(g),
  mimic_chest: mimicChest,
};
