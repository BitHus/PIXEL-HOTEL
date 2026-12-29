// COLD READER round 3 (9 Dec): the guide's 'decorate' step (hang a piece on the tavern wall) put its mark on the REGISTER (highlight3d
// maps back_wall -> register), so a new player with no wall piece tapped the register and got the bar panel. Now the step points at
// what to press next: no wall piece in the bag = the Catalog button (Furniture, On the wall); one in the bag = the Bag. Pure.
// T13B-1 (tester 13 Dec B): a first buy drops straight into placing (build mode, bag and hotbar hidden) and the card still said "Open
// your bag". The step now has a phase per sub-state (decoratePhase) with its own words and mark, right again after Cancel.
import { isKitchenPiece, type GuideV2Target } from '@pixel-hotel/shared';

// CALM SCREEN 20 DEC: the Catalog disc left the right column; the gem pill (coins) opens the catalog, so the buy phase marks it.
const CATALOG: GuideV2Target = { kind: 'hudButton', button: 'gems' };
const BAG: GuideV2Target = { kind: 'hudButton', button: 'hotbar' };
const BUILD: GuideV2Target = { kind: 'hudButton', button: 'build' };

/**
 * buy = no piece yet (the Catalog); bag = one waits in the bag (open the bag, tap it, Place); leave_build = one waits in the bag but
 * build mode is on (the bag is hidden there); aim = a wall piece's ghost is out but red (tap a free wall spot); aim_free = the same for
 * any other piece (tap a free spot); place = its ghost fits (press Place).
 * T15B-1 (tester 15 Dec B): ANY piece placed in the tavern finishes the step (First buys holds no wall piece and the step looped), so
 * every ghost leads to Place; 'other' (finish that first) is gone.
 */
export type DecoratePhase = 'buy' | 'bag' | 'leave_build' | 'aim' | 'aim_free' | 'place';

export interface DecorateView {
  /** A piece that can go into the tavern waits in the bag (decorPieceInBag; the old name kept). */
  bagHasWallPiece: boolean;
  buildOn: boolean;
  /** The ghost being placed (null = none): a wall piece or not, and whether it fits where it is. */
  placing: { wall: boolean; valid: boolean } | null;
}

/** The decorate step's sub-state from what the player sees (state only: right again after a Cancel, a closed panel or a reload). */
export function decoratePhase(v: DecorateView): DecoratePhase {
  if (v.placing) return v.placing.valid ? 'place' : v.placing.wall ? 'aim' : 'aim_free';
  if (!v.bagHasWallPiece) return 'buy';
  return v.buildOn ? 'leave_build' : 'bag';
}

/** The bits of a furniture type the decorate step reads. */
interface DecorType {
  wall?: boolean;
  placeIn: string;
}

/** T15B-1: the bag piece the decorate step points at: a wall piece first, else any piece that may stand in the tavern; null = none.
 *  FIRST HOUR 27 DEC: never a kitchen station (the level 2 gift is a prep table: placing it ended the step and nobody learned to buy a chair). */
export function decorPieceInBag(typeIds: readonly string[], type: (id: string) => DecorType): string | null {
  const fits = typeIds.filter((id) => {
    const p = type(id).placeIn;
    return !isKitchenPiece(id) && (p === 'shop' || p === 'both');
  });
  return fits.find((id) => type(id).wall === true) ?? fits[0] ?? null;
}

/** T15B-1: the count whose rise ticks the decorate step: in the tavern ('shop') every placed piece but the kitchen stations, elsewhere only wall pieces. */
export function tavernPieceCount(roomKind: string, items: readonly { typeId: string }[], isWall: (typeId: string) => boolean): number {
  return roomKind === 'shop' ? items.filter((i) => !isKitchenPiece(i.typeId)).length : items.filter((i) => isWall(i.typeId)).length;
}

export function decorateHint(phase: DecoratePhase, here: boolean): string {
  if (decorateAway(phase, here)) return 'Return to your tavern. Your furniture is in your bag.';
  switch (phase) {
    case 'buy': return 'Open First buys. Put a chair by a table.';
    case 'leave_build': return 'Close Build. Open your bag and pick your furniture.';
    case 'bag': return 'Tap Place, pick a free spot, then press Place again.';
    case 'aim': return 'Pick a clear spot on the wall, then press Place.';
    case 'aim_free': return 'Pick a clear spot, then press Place.';
    case 'place': return 'Press Place to confirm or tap another spot.';
  }
}

export const DECORATE_AWAY = { line: 'Go into your tavern, then open your bag' } as const;

/** FIRST HOUR 18 DEC: the 'buy' line: the Catalog's First buys tile and a chair (25 Dec: one more guest; any tavern piece ticks). */
export const DECORATE_BUY = { line: 'Tap your gems, then buy a chair' } as const;

/** True when the step's line is the 'go into the tavern' one: a piece in the bag (no ghost out) while away from the tavern. */
export function decorateAway(phase: DecoratePhase, inTavern: boolean): boolean {
  return !inTavern && (phase === 'bag' || phase === 'leave_build');
}

/** The card line + pill word per phase (at most 8 words); null = the step's own line (buy). Away from the tavern (T13C-2) a piece in
 *  the bag says go inside. */
export function decorateLine(phase: DecoratePhase, inTavern = true): { line: string } | null {
  if (decorateAway(phase, inTavern)) return DECORATE_AWAY;
  switch (phase) {
    case 'buy':
      // FIRST HOUR 18 DEC (tester: the pill said only 'Decorate' and the player opened Build, which lists placed pieces): name the path.
      return DECORATE_BUY;
    case 'bag':
      return { line: 'Open your bag, tap the piece, then Place' };
    case 'leave_build':
      return { line: 'Tap Build to close it, then your bag' };
    case 'aim':
      return { line: 'Tap a free spot on a wall' };
    case 'aim_free':
      return { line: 'Tap a free spot for it' };
    case 'place':
      return { line: 'Press Place to put it there' };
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
