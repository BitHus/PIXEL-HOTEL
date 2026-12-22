// COLD READER round 2 (8 Dec): while a pour waits (or the avatar walks to the tap for one) every press in the tavern belongs to the pour,
// so a QUICK TAP on the barrel beside the tap poured a short mug and a tap on the floor seemed to do nothing. Now a quick tap on a CLEAR
// target goes through to the normal room tap (walk, use, serve) instead: a station or any other usable piece, another guest, or floor far
// from the tap stand. The tap stand itself, the guest the pour is for and floor next to the stand stay the pour's (a hold pours; a quick
// tap there says 'Hold to pour'). Pure: the caller finds the target and the distance.

/** Floor taps farther than this (CSS px) from the tap stand on screen are walks, nearer ones stay the pour's. */
export const POUR_PASS_FLOOR_PX = 110;

/** Piece types that belong to the pour itself (a tap on them never leaves it). */
const POUR_OWN = new Set(['tap_stand']);

/** The counter the stand stands on: inside the stand's touch box it is the stand, never a panel of its own. */
const COUNTER = new Set(['bar', 'register']);

/**
 * TAVERN VIEW 22 DEC (owner: a tap at the taps kept opening the register's panel): inside the stand's touch box a direct hit on another piece
 * (the barrel beside it) wins over the stand, but not on the counter itself.
 */
export function beatsStand(typeId: string): boolean {
  return !POUR_OWN.has(typeId) && !COUNTER.has(typeId);
}

export type PourPassTarget = { kind: 'guest'; id: number } | { kind: 'item'; typeId: string } | null;

/** True = this quick tap leaves the pour and acts as a normal room tap. `standPx` = distance to the nearest tap stand on screen (null = none shown). */
export function pourPasses(target: PourPassTarget, waitedGuest: number | null, standPx: number | null): boolean {
  if (target?.kind === 'guest') return target.id !== waitedGuest;
  if (target?.kind === 'item') return !POUR_OWN.has(target.typeId);
  return standPx === null || standPx > POUR_PASS_FLOOR_PX;
}
