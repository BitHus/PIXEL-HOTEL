import type { Bone } from 'three';
import type { Pose } from '../pose3d.ts';
import { BLOCKY } from './proportions.ts';

/** The seated doll: knees up and forward, flat soles on the seat (its legs are too short to hang over the edge, and the table is near). Keep all
 * footwear at its original size. Turn pointed toes away from the table. Cross the long curled slippers with one sole in front of the other.
 * `hem` = it wears a skirt, robe or coat: the legs stay folded under it, so no boot comes through the cloth. */
export function seatLegs(rot: Pose['rot'], seated: boolean, style: string | undefined, k: number,
  thighL: Bone, thighR: Bone, hem = false): void {
  if (!seated && thighR.position.z === 0 && thighL.position.z === 0 && thighR.position.x === BLOCKY.legX) return;
  const curl = style === 'gilded_slippers';
  const long = style === 'pointed_shoes' || style === 'clogs' || style === 'steel_sabatons';
  const toe = curl ? -Math.PI / 2 : long ? 0.85 : style === 'starstep_boots' ? -0.62 : 0;
  if (seated) {
    rot.thighL.x = rot.thighR.x = -2.76;
    rot.thighL.z = rot.thighR.z = 0;
    rot.shinL.x = rot.shinR.x = 2.76;
    rot.shinR.y = toe;
    rot.shinL.y = -toe;
  }
  const apart = Math.max(1, BLOCKY.legW / 0.165); // stouter legs: the crossed slippers lie further apart
  const z = long ? 0.012 : hem ? -0.055 : 0.08;
  thighL.position.z = blend(thighL.position.z, seated ? (curl ? 0.172 * apart : z) : 0, k);
  thighR.position.z = blend(thighR.position.z, seated ? (curl ? -0.082 * apart : z) : 0, k);
  thighR.position.x = blend(thighR.position.x, seated && curl ? 0.18 : BLOCKY.legX, k);
  thighL.position.x = -thighR.position.x;
}

function blend(from: number, to: number, k: number): number {
  return Math.abs(to - from) < 0.0001 ? to : from + (to - from) * k;
}
