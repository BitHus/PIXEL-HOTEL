import { CHEER_ROARING, CHEER_WARM } from '@pixel-hotel/shared';
import { MathUtils } from 'three';

/** Visual lift for the inn hearth. HouseView supplies null when cheer is off. */
export function cheerLift(cheer: number | null | undefined): number {
  return cheer == null || !Number.isFinite(cheer) ? 0 : MathUtils.smoothstep(cheer, CHEER_WARM, CHEER_ROARING);
}
