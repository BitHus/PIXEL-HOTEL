// COLD READER round 3 (9 Dec): the guide's 'decorate' step (hang a piece on the tavern wall) put its mark on the REGISTER (highlight3d
// maps back_wall -> register), so a new player with no wall piece tapped the register and got the bar panel. Now the step points at
// what to press next: no wall piece in the bag = the Catalog button (Furniture, On the wall); one in the bag = the Bag. Pure.
import type { GuideV2Target } from '@pixel-hotel/shared';

const CATALOG: GuideV2Target = { kind: 'hudButton', button: 'catalog' };
const BAG: GuideV2Target = { kind: 'hudButton', button: 'hotbar' };

/** The target the guide marks for this step: the decorate step by what the bag holds; every other step keeps its own. */
export function decorateTarget(stepId: string | null, own: GuideV2Target | null, bagHasWallPiece: boolean): GuideV2Target | null {
  if (stepId !== 'decorate' || own === null) return own;
  return bagHasWallPiece ? BAG : CATALOG;
}
