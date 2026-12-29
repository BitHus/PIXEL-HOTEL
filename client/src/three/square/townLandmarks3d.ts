// HOUSE LOOK v2 LANDMARKS (owner 4 Dec: 'a few taller landmark buildings: town hall / bell tower / guild house'): the crowns that make
// three houses of the town stand out over the roofs (shared townLook.ts TOWN_LANDMARKS picks them by name). Built in the house's own frame
// (+z = its front) on top of the normal house: the TOWN HALL gets a clock in its street gable, a bell turret on its ridge and a banner;
// the BELL TOWER a stone tower rising through the back of its roof with an open belfry and a spire; the GUILD HOUSE a cross gable over
// its front with two long banners. Everything stays under 7 high (the fade and the camera). Cheap pieces only
// (townPieces3d.ts), baked with the house's block. Original code-built art, Endesga palette names only. No rules here.
import * as THREE from 'three';
import type { FacadeLook } from '@pixel-hotel/shared';
import { cone, disc, plate, poly, shell, tube, type Tone } from './townPieces3d.ts';
import { ringSnow, spire as spireAt } from './snowCap3d.ts';
import { tileTone } from './roofTone.ts';
import { littleSnow, plasterOf, roofAt, type HouseDims } from './townRoofs3d.ts';
import { painted } from '../nature/paint3d.ts';

/** The highest point a crown may reach (the town test keeps every house under 7). */
const CROWN_TOP = 6.94;

/** A belfry: a stone block with a dark arched opening and a bell on each side, a cornice and a spire with a gilded finial on top.
 * (x, z) = its middle, `w` = its side, from y0 (the block's bottom) and y1 (the cornice); the spire reaches CROWN_TOP. */
function belfry(p: THREE.Object3D, x: number, z: number, w: number, y0: number, y1: number, spire: Tone, snow: boolean): void {
  shell(p, w, y1 - y0, w, 'silver', x, y0, z);
  const oh = Math.min(0.55, (y1 - y0) * 0.6);
  const oy = y1 - oh - 0.1;
  const ow = w * 0.42;
  const half = w / 2 + 0.006;
  plate(p, ow, oh, 'night', x, oy, z + half);
  plate(p, ow, oh, 'night', x, oy, z - half).rotation.y = Math.PI;
  plate(p, ow, oh, 'night', x + half, oy, z, 'x+');
  plate(p, ow, oh, 'night', x - half, oy, z, 'x-');
  tube(p, w * 0.12, w * 0.17, oh * 0.5, 'gold', x, oy + oh * 0.35, z, 6);
  shell(p, w + 0.14, 0.09, w + 0.14, 'steel', x, y1, z);
  const fin = 0.2;
  const sh = Math.max(0.4, CROWN_TOP - fin - (y1 + 0.09));
  cone(p, ((w + 0.1) / 2) * Math.SQRT2, sh, spire, x, y1 + 0.09, z);
  if (snow) ringSnow(p, { sides: 4, seed: 4, thick: 0.08, tip: 0.86, notch: 0.6, at: spireAt(x, z, ((w + 0.1) / 2) * Math.SQRT2, y1 + 0.09, y1 + 0.09 + sh, 4, Math.PI / 4) });
  cone(p, 0.06, fin, 'gold', x, y1 + 0.09 + sh - 0.02, z);
}

/** A long hanging banner on the plane z: a rod, the cloth, a gold hem (owner: no emblem). (x, top) = its rod's middle. */
function banner(p: THREE.Object3D, x: number, top: number, z: number, w: number, h: number, cloth: Tone, timber: Tone): void {
  plate(p, w + 0.14, 0.05, timber, x, top - 0.02, z + 0.02);
  plate(p, w, h, cloth, x, top - h, z + 0.012);
  plate(p, w, 0.07, 'gold', x, top - h + 0.1, z + 0.016);
}

/** The TOWN HALL: a clock in the street gable (or the top floor), a bell turret on the ridge, a banner between the top windows. */
function hall(p: THREE.Object3D, h: HouseDims, look: FacadeLook, snow: boolean): void {
  const zf = h.D / 2 + h.jut + 0.03;
  const cy = h.ridge === 'z' ? h.wallH + h.rise * 0.45 : h.wallH - 0.5;
  disc(p, 0.36, 'gold', 0, cy, zf, 8);
  disc(p, 0.3, 'cream', 0, cy, zf + 0.004, 8);
  plate(p, 0.04, 0.22, 'outline', 0, cy - 0.02, zf + 0.008);
  plate(p, 0.17, 0.04, 'outline', 0.07, cy - 0.02, zf + 0.008);
  const tz = h.jut / 2;
  belfry(p, 0, tz, 0.66, h.ridgeY - 0.2, Math.min(h.ridgeY + 0.75, CROWN_TOP - 1.0), tileTone('slate'), snow);
  plate(p, 0.3, 0.1, 'gold', 0, CROWN_TOP - 0.24, tz, 'x+');
  banner(p, 0, h.wallH - 0.14, zf, 0.4, 0.86, 'crimson', look.timber);
}

/** The BELL TOWER's side and where it stands in the house frame: on the front's left corner, a little proud of the facade, so its whole
 * stone shaft shows from the street and rises through the eaves to the belfry. */
export const TOWER_W = 1.36;
export const towerSpot = (h: HouseDims): { x: number; z: number } => ({ x: -h.W / 2 + TOWER_W / 2, z: h.D / 2 + h.jut - TOWER_W / 2 + 0.12 });

/** The BELL TOWER: a square stone shaft up the front corner (slit windows, a string course, pale quoins), an open belfry and a spire. */
function tower(p: THREE.Object3D, h: HouseDims, snow: boolean): void {
  const w = TOWER_W;
  const { x, z } = towerSpot(h);
  const y1 = CROWN_TOP - 1.0;
  belfry(p, x, z, w, 0, y1, 'dusk', snow);
  const zf = z + w / 2 + 0.008;
  for (const y of [1.6, 3.0, 4.3]) plate(p, 0.14, 0.42, 'night', x, y, zf);
  plate(p, w + 0.04, 0.1, 'steel', x, h.wallH - 0.05, zf + 0.002);
  for (const s of [-1, 1]) for (let y = 0.1; y < y1 - 0.8; y += 0.55) plate(p, 0.2, 0.16, 'white', x + s * (w / 2 - 0.1), y, zf + 0.002);
  // A plain door at its foot.
  plate(p, 0.5, 0.86, 'walnut', x, 0, zf + 0.002);
}

/** The GUILD HOUSE: a cross gable over the middle of the front with a window, two long banners down the top floor. */
function guild(p: THREE.Object3D, h: HouseDims, look: FacadeLook, snow: boolean): void {
  const zf = h.D / 2 + h.jut + 0.02;
  const gw = 1.9;
  const y0 = h.wallH - 0.04;
  const eaveY = y0 + 0.56;
  // Never over the main ridge: it runs back into the big roof and ends in the valley (a flat red sheet stuck out behind the house).
  const peak = Math.min(eaveY + 0.78, h.ridgeY - 0.12);
  const plaster = plasterOf(look);
  poly(p, plaster, [[-gw / 2, y0, zf], [gw / 2, y0, zf], [gw / 2, eaveY, zf], [-gw / 2, eaveY, zf]], [0, 0, 1]);
  poly(p, plaster, [[-gw / 2, eaveY, zf], [gw / 2, eaveY, zf], [0, peak, zf]], [0, 0, 1]);
  const roofTone: Tone = tileTone(look.roof);
  const zAt = (y: number): number => h.jut / 2 + roofAt(h, y) - 0.05;
  for (const s of [-1, 1] as const) {
    painted(poly(p, roofTone, [[0, peak + 0.06, zf + 0.14], [0, peak + 0.06, zAt(peak + 0.06)], [s * (gw / 2 + 0.16), eaveY - 0.06, zAt(eaveY - 0.06)], [s * (gw / 2 + 0.16), eaveY - 0.06, zf + 0.14]], [s, 1, 0]), 'tiles');
    poly(p, 'walnut', [[0, peak + 0.1, zf + 0.15], [s * (gw / 2 + 0.18), eaveY - 0.04, zf + 0.15], [s * (gw / 2 + 0.18), eaveY - 0.16, zf + 0.15], [0, peak - 0.04, zf + 0.15]], [0, 0, 1]);
  }
  if (snow) littleSnow(p, 0, zf + 0.18, zAt(peak + 0.06), gw / 2 + 0.16, peak + 0.07, eaveY - 0.05, { small: false, lobe: 1.2, thick: 0.17 });
  cone(p, 0.08, 0.42, 'gold', 0, peak + 0.06, zf + 0.06);
  plate(p, 0.5, 0.4, look.timber, 0, y0 + 0.06, zf + 0.006);
  plate(p, 0.4, 0.32, 'navy', 0, y0 + 0.1, zf + 0.012);
  for (const s of [-1, 1]) banner(p, s * (h.W / 2 - 0.3), h.wallH - 0.18, zf + 0.04, 0.28, 1.6, 'crimson', look.timber);
}

/** The crown of a landmark house (nothing for an ordinary house). */
export function landmarkCrown(p: THREE.Object3D, h: HouseDims, look: FacadeLook, snow: boolean): void {
  if (look.landmark === 'hall') hall(p, h, look, snow);
  else if (look.landmark === 'tower') tower(p, h, snow);
  else if (look.landmark === 'guild') guild(p, h, look, snow);
}
