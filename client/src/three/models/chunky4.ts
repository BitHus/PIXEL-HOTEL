// 3D furniture ROUND 4 (artist 2 Dec, docs/ART-FURNITURE-3D.md): the wall pieces and the last thin old builds (banners, lanterns,
// chandeliers, fish, net, bat fan; lollipop lamp, gumball chair, skull trophy, planter, bale, mimic). Same rules CH1-CH8:
// fat parts (>= 0.12 structure), rounded, 3 tones, no black, ids / footprints / fire spots / seat height unchanged.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { mat, matLook } from '../kit.ts';
import { brass, bx, cy, fire, glass, glow, iron, ring, rod, type Build } from './common.ts';
import { rb, sph } from './chunky.ts';
import { cyX, disc, dot, ex } from './chunky2.ts';

const WALL = -0.06; // the wall plane (models/wall.ts W)
const gloss = (c: PaletteName): THREE.Material => matLook(c, { rough: 0.16, metal: 0.04 });
const jelly = (c: PaletteName, opacity = 0.7, glowAmt = 0.4): THREE.Material => matLook(c, { rough: 0.08, opacity, glow: glowAmt });
const shine = (p: THREE.Object3D, x: number, y: number, z: number, s = 0.05): void => { dot(p, s, mat('white', 0.9), x, y, z).scale.set(1.3, 0.55, 1); };

/** A hanging cloth banner: fat dark pole with brass knobs, a chunky tapered cloth with a pointed tail, a gold border and an emblem. */
function banner(g: THREE.Group, w: number, cloth: PaletteName, trim: PaletteName, emblem: 'ring' | 'crown' | 'flake'): void {
  const hw = Math.min(0.4, w * 0.4);
  cyX(g, 0.04, hw * 2 + 0.1, 'walnut', 0, 1.62, WALL + 0.08, 6);
  for (const s of [-1, 1]) sph(g, 0.06, brass(), s * (hw + 0.05), 1.62, WALL + 0.08);
  ex(g, [[-hw, 1.56], [hw, 1.56], [hw, 0.34], [0, 0.12], [-hw, 0.34]], 0.05, cloth, 0, 0, WALL + 0.03, 0.02);
  rb(g, hw * 2 + 0.04, 0.09, 0.05, trim, 0, 1.44, WALL + 0.1, 0.03);
  rb(g, hw * 2 + 0.04, 0.07, 0.05, trim, 0, 0.5, WALL + 0.1, 0.025);
  if (emblem === 'crown') {
    // ICONS R12: the crown 1.45x with pointed tips and three red jewels (it was a small gold comb at 32 px).
    rb(g, 0.5, 0.18, 0.06, trim, 0, 0.82, WALL + 0.12, 0.05);
    for (const x of [-0.19, 0, 0.19]) {
      rb(g, 0.12, 0.2, 0.06, trim, x, 0.98, WALL + 0.12, 0.035);
      cy(g, 0, 0.07, 0.12, trim, x, 1.16, WALL + 0.15, 4);
    }
    for (const x of [-0.15, 0, 0.15]) dot(g, 0.045, 'crimson', x, 0.91, WALL + 0.17);
  } else if (emblem === 'flake') {
    // MIDWINTER BANNER (ICONS R12, own model; was the plain banner tinted navy): a big white six-armed snowflake.
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      const dx = Math.cos(a) * 0.24, dy = Math.sin(a) * 0.24;
      rod(g, [-dx, 0.98 - dy, WALL + 0.13], [dx, 0.98 + dy, WALL + 0.13], 0.035, trim, 6);
      for (const s of [-1, 1]) dot(g, 0.05, trim, s * dx, 0.98 + s * dy, WALL + 0.13);
    }
    dot(g, 0.07, 'sky', 0, 0.98, WALL + 0.15);
  } else {
    disc(g, 0.17, 0.05, trim, 0, 0.98, WALL + 0.12, 14);
    disc(g, 0.09, 0.05, cloth, 0, 0.98, WALL + 0.15, 12);
  }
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

/** Mounted fish: an oak plaque on the wall, a fat silver fish with a tail fin and an eye, a brass tag. */
function mountedFish(g: THREE.Group, w: number): void {
  rb(g, w * 0.92, 0.62, 0.12, 'oak', 0, 0.86, WALL + 0.06, 0.05);
  rb(g, w * 0.82, 0.5, 0.05, 'walnut', 0, 0.92, WALL + 0.14, 0.03);
  const body = sph(g, 0.3, iron('steel'), -0.08, 1.16, WALL + 0.26);
  body.scale.set(1.5, 0.78, 0.5);
  const belly = sph(g, 0.2, 'silver', -0.1, 1.07, WALL + 0.3);
  belly.scale.set(1.5, 0.55, 0.5);
  ex(g, [[0, 0], [0.26, 0.2], [0.26, -0.2]], 0.07, 'slate', 0.34, 1.16, WALL + 0.2, 0.02);
  ex(g, [[0, 0], [0.18, 0.14], [0.3, 0]], 0.06, 'steel', -0.14, 1.3, WALL + 0.22, 0.015);
  dot(g, 0.06, 'cream', -0.4, 1.2, WALL + 0.4);
  dot(g, 0.03, 'night', -0.4, 1.2, WALL + 0.45);
  rb(g, 0.34, 0.1, 0.04, brass(), 0, 0.72, WALL + 0.17, 0.02);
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
  sph(g, 0.27, 'rose', 0, 1.26, 0.32).scale.set(1, 0.6, 1);
  ring(g, 0.27, 0.05, brass(), 0, 1.16, 0.32, 14);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    dot(g, 0.07, 'white', Math.cos(a) * 0.27, 1.0 - (i % 2) * 0.1, 0.32 + Math.sin(a) * 0.27);
  }
  sph(g, 0.1, glow('white', 1.2), 0, 1.06, 0.32);
  fire(g, 0, 1.08, 0.32, 0.05, 1.8, 3.5);
}

/** Lollipop lamp: a fat cream plinth, a fat striped stem, a big lit sugar globe with a swirl ring and a bow. */
function lollipopLamp(g: THREE.Group): void {
  rb(g, 0.6, 0.14, 0.6, gloss('cream'), 0, 0, 0, 0.06);
  for (let i = 0; i < 5; i++) cy(g, 0.075, 0.075, 0.25, gloss(i % 2 ? 'rose' : 'white'), 0, 0.12 + i * 0.25, 0, 8);
  sph(g, 0.4, jelly('rose', 0.6, 0.6), 0, 1.8, 0);
  const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 5, 18), gloss('magenta'));
  swirl.position.set(0, 1.8, 0);
  swirl.rotation.y = 0.25;
  g.add(swirl);
  const sw2 = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 5, 14), gloss('magenta'));
  sw2.position.set(0, 1.8, 0.3);
  g.add(sw2);
  for (const s of [-1, 1]) { const b = rb(g, 0.2, 0.13, 0.08, gloss('crimson'), 0, 0, 0, 0.04); b.rotation.z = s * 0.5; b.position.set(s * 0.1, 1.38, 0.06); }
  sph(g, 0.07, gloss('crimson'), 0, 1.38, 0.08);
  shine(g, -0.18, 2.02, 0.28, 0.07);
  fire(g, 0, 1.72, 0, 0.07, 1.8, 4);
}

/** Confectioner's chair: five boiled sweets on a round oak back, a wool cushion and brass pins. */
function gumballChair(g: THREE.Group): void {
  const pin = matLook('gold', { rough: 0.55, metal: 0.4 });
  rb(g, 0.64, 0.16, 0.62, 'oak', 0, 0.36, 0.02, 0.08);
  rb(g, 0.5, 0.07, 0.48, 'forest', 0, 0.5, 0.04, 0.03);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    cy(g, 0.075, 0.075, 0.3, 'tan', sx * 0.24, 0.1, sz * 0.22, 8);
    dot(g, 0.11, 'walnut', sx * 0.24, 0.11, sz * 0.22);
  }
  for (const sx of [-1, 1]) {
    cy(g, 0.06, 0.06, 0.4, 'walnut', sx * 0.17, 0.5, -0.26, 8);
    dot(g, 0.04, pin, sx * 0.21, 0.44, 0.32);
  }
  disc(g, 0.34, 0.14, 'oak', 0, 1.06, -0.26, 20);
  const dots: [number, number, PaletteName][] = [[-0.15, 0.1, 'crimson'], [0.1, 0.15, 'cream'], [0.16, -0.08, 'forest'], [-0.1, -0.13, 'cream']];
  for (const [x, y, c] of dots) sph(g, 0.095, c, x, 1.06 + y, -0.17).scale.z = 0.6;
  disc(g, 0.11, 0.035, matLook('steel', { rough: 0.65, metal: 0.3 }), 0, 1.06, -0.16, 12);
  sph(g, 0.085, pin, 0, 1.06, -0.117).scale.z = 0.6;
}

/** Skull trophy: a fat slate plinth with a steel cap, a big skull with two thick horns. */
function skullTrophy(g: THREE.Group): void {
  rb(g, 0.56, 0.32, 0.56, 'slate', 0, 0, 0, 0.08);
  rb(g, 0.64, 0.08, 0.64, 'steel', 0, 0.32, 0, 0.04);
  sph(g, 0.24, 'cream', 0, 0.66, 0).scale.set(1, 0.95, 1);
  rb(g, 0.28, 0.16, 0.24, 'cream', 0, 0.42, 0.1, 0.05);
  // ICONS R12: deep sockets set into the face, a nose, and BULL horns that sweep OUT then up in three tapering tan segments (the two
  // straight rods up read as rabbit ears).
  for (const s of [-1, 1]) {
    dot(g, 0.085, 'night', s * 0.1, 0.68, 0.225).scale.set(1, 1.1, 0.55);
    const hp: [number, number, number][] = [[s * 0.18, 0.74, 0], [s * 0.33, 0.77, 0.02], [s * 0.43, 0.88, 0.02], [s * 0.45, 1.05, -0.02]];
    hp.slice(1).forEach((p, i) => { rod(g, hp[i]!, p, 0.075 - i * 0.017, i === 2 ? 'sand' : 'tan', 6); sph(g, 0.075 - i * 0.017, i === 2 ? 'sand' : 'tan', ...p); });
  }
  dot(g, 0.04, 'night', 0, 0.57, 0.24).scale.set(1, 1, 0.5);
}

/** Stone planter: a fat slate tub with a steel rim, soil and a round bush with butter flowers. */
function stonePlanter(g: THREE.Group): void {
  rb(g, 0.78, 0.52, 0.78, 'slate', 0, 0, 0, 0.1);
  rb(g, 0.86, 0.1, 0.86, 'steel', 0, 0.5, 0, 0.05);
  rb(g, 0.64, 0.05, 0.64, 'walnut', 0, 0.58, 0, 0.02);
  for (const [x, z, r, y, c] of [[0, 0, 0.32, 0.9, 'green'], [0.2, 0.14, 0.22, 0.72, 'forest'], [-0.2, 0.14, 0.2, 0.7, 'forest'], [-0.12, -0.18, 0.22, 0.76, 'forest'], [0.18, -0.12, 0.2, 0.74, 'green']] as const) sph(g, r, c, x, y, z);
  for (const [x, y, z] of [[0.1, 0.84, 0.3], [-0.24, 0.8, 0.06], [0.04, 1.2, 0.04]] as const) dot(g, 0.06, 'butter', x, y, z);
}

/** Straw bale: a fat butter bale with two thick tan bands and gold straw tufts. */
function strawBale(g: THREE.Group): void {
  rb(g, 0.88, 0.58, 0.72, 'butter', 0, 0, 0, 0.12, 2);
  for (const x of [-0.22, 0.22]) rb(g, 0.1, 0.62, 0.76, 'tan', x, -0.02, 0, 0.04);
  for (let i = 0; i < 4; i++) rb(g, 0.16, 0.05, 0.05, 'gold', -0.3 + i * 0.2, 0.2 + (i % 2) * 0.16, 0.37, 0.02).rotation.z = i % 2 ? 0.3 : -0.3;
  for (let i = 0; i < 3; i++) rb(g, 0.04, 0.04, 0.16, 'sand', -0.26 + i * 0.26, 0.6, (i % 2) * 0.1, 0.015).rotation.y = i;
}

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
  banner: (g, w) => banner(g, w, 'crimson', 'gold', 'ring'),
  kings_banner: (g, w) => banner(g, w, 'plum', 'gold', 'crown'),
  midwinter_banner: (g, w) => banner(g, w, 'navy', 'white', 'flake'),
  brass_wall_lantern: brassWallLantern,
  mounted_fish: (g, w) => mountedFish(g, w),
  bat_wing_fan: (g, w) => batWingFan(g, w),
  fishing_net: (g, w) => fishingNet(g, w),
  iron_chandelier: (g, w) => ironChandelier(g, w),
  pearl_chandelier: pearlChandelier,
  lollipop_lamp: lollipopLamp,
  gumball_chair: gumballChair,
  skull_trophy: skullTrophy,
  stone_planter: stonePlanter,
  straw_bale: strawBale,
  mimic_chest: mimicChest,
};
