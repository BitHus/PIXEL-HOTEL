// TAVERN LOOK 13 DEC (owner: "the register is still facing the wrong way"): a piece the STAFF works (the register: keys, price window,
// coin tray) turns its working face to the person behind the bar, whatever facing it was placed with, on every bar piece and orientation,
// old saves too. Look only: the item's saved facing is untouched. A bar piece's front (its facing) looks at the guests; staff stand behind.
// Tap stands are NOT turned: their paddle handles already sit at the back of the tower (staff side) and their badges, spouts and mug
// gauges face the guests and the camera, as on a real bar.
import { getFurnitureType, type Facing } from '@pixel-hotel/shared';
import { YAW } from '../core/facing.ts';

/** Types whose model's front (+z) is the staff's working face. */
export const STAFF_FACING_TYPES: ReadonlySet<string> = new Set(['register']);

/** The yaw of a staff-facing piece standing on a served-from-behind piece (its front to the staff side), else null (use its own facing). */
export function staffFacingYaw(typeId: string, under: { typeId: string; facing: Facing } | undefined): number | null {
  if (!under || !STAFF_FACING_TYPES.has(typeId)) return null;
  if (getFurnitureType(under.typeId).servedFromBehind !== true) return null;
  return YAW[under.facing] + Math.PI;
}
