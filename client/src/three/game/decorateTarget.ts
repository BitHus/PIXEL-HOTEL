// COLD READER round 3 (9 Dec): the guide's 'decorate' step (hang a piece on the tavern wall) put its mark on the REGISTER (highlight3d
// maps back_wall -> register), so a new player with no wall piece tapped the register and got the bar panel. Now the step points at
// what to press next: no wall piece in the bag = the Catalog button (Furniture, On the wall); one in the bag = the Bag. Pure.
// T13B-1 (tester 13 Dec B): a first buy drops straight into placing (build mode, bag and hotbar hidden) and the card still said "Open
// your bag". The step now has a phase per sub-state (decoratePhase) with its own words and mark, right again after Cancel.
import type { GuideV2Target } from '@pixel-hotel/shared';

const CATALOG: GuideV2Target = { kind: 'hudButton', button: 'catalog' };
const BAG: GuideV2Target = { kind: 'hudButton', button: 'hotbar' };
const BUILD: GuideV2Target = { kind: 'hudButton', button: 'build' };

/**
 * buy = no wall piece yet (the Catalog); bag = one waits in the bag (open the bag, tap it, Place); leave_build = one waits in the bag but
 * build mode is on (the bag is hidden there); aim = its ghost is out but red (tap a free wall spot); place = its ghost fits (press Place);
 * other = another piece is being placed (finish that first).
 */
export type DecoratePhase = 'buy' | 'bag' | 'leave_build' | 'aim' | 'place' | 'other';

export interface DecorateView {
  bagHasWallPiece: boolean;
  buildOn: boolean;
  /** The ghost being placed (null = none): a wall piece or not, and whether it fits where it is. */
  placing: { wall: boolean; valid: boolean } | null;
}

/** The decorate step's sub-state from what the player sees (state only: right again after a Cancel, a closed panel or a reload). */
export function decoratePhase(v: DecorateView): DecoratePhase {
  if (v.placing) return !v.placing.wall ? 'other' : v.placing.valid ? 'place' : 'aim';
  if (!v.bagHasWallPiece) return 'buy';
  return v.buildOn ? 'leave_build' : 'bag';
}

/** T13C-2: the line while the piece waits in the bag but the player is not in the tavern (it only goes up there). */
export const DECORATE_AWAY = { line: 'Go into your tavern, then open your bag', short: 'Go to the tavern' } as const;

/** True when the step's line is the 'go into the tavern' one: a piece in the bag (no ghost out) while away from the tavern. */
export function decorateAway(phase: DecoratePhase, inTavern: boolean): boolean {
  return !inTavern && (phase === 'bag' || phase === 'leave_build');
}

/** The card line + pill word per phase (at most 8 words); null = the step's own line (buy). Away from the tavern (T13C-2) a piece in
 *  the bag says go inside. */
export function decorateLine(phase: DecoratePhase, inTavern = true): { line: string; short: string } | null {
  if (decorateAway(phase, inTavern)) return DECORATE_AWAY;
  switch (phase) {
    case 'buy':
      return null;
    case 'bag':
      return { line: 'Open your bag, tap the piece, then Place', short: 'Open your bag' };
    case 'leave_build':
      return { line: 'Tap Build to close it, then your bag', short: 'Close Build' };
    case 'aim':
      return { line: 'Tap a free spot on a wall', short: 'Tap a wall' };
    case 'place':
      return { line: 'Press Place to hang it there', short: 'Press Place' };
    case 'other':
      return { line: 'Place or cancel this piece first', short: 'Finish placing' };
  }
}

/** The target the guide marks for this step: the decorate step by its phase; every other step keeps its own. While a ghost is out the
 *  ghost itself is the thing (and the Place button glows as a panel mark): no HUD or world mark. */
export function decorateTarget(stepId: string | null, own: GuideV2Target | null, phase: DecoratePhase, inTavern = true): GuideV2Target | null {
  if (stepId !== 'decorate' || own === null) return own;
  // T13C-2: away from the tavern the bag is no use (the piece only goes up there): no HUD mark, the card says go inside.
  if (decorateAway(phase, inTavern)) return null;
  switch (phase) {
    case 'buy':
      return CATALOG;
    case 'bag':
      return BAG;
    case 'leave_build':
      return BUILD;
    default:
      return null;
  }
}
