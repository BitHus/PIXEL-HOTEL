// WORLD MARKS, the shared values (plain module state like game/guidePin.ts: no rules, nothing stored):
//   - the station the GUIDE points at now (game/progress3d.ts sets it; the tavern's mark layer draws it as the family's pointer, in
//     place of the station's own mark). While no mark layer has claimed it, progress3d keeps its own 3D mark (highlight3d.ts).
//   - the marks as drawn this frame (worldMarks3d.ts writes them; game/tapForgive3d.ts reads them for the 44 px touch boxes).
// HOOK (realm / land marks, not adopted yet): a second layer can claim and read the same values; the tokens are worldMarks.ts MARK.
import type { PlacedMark } from './worldMarks.ts';

let guideUid: number | null = null;
let claimed = false;
let placed: readonly PlacedMark[] = [];

/** The furniture uid the guide marks now (null = none, or the target is not a placed piece). */
export function setGuideStation(uid: number | null): void {
  guideUid = uid;
}
export function guideStation(): number | null {
  return guideUid;
}

/** A mark layer draws the guide's station mark (the tavern is on screen); false = nobody does, the caller draws its own. */
export function claimGuideStation(on: boolean): void {
  claimed = on;
}
export function guideStationClaimed(): boolean {
  return claimed;
}

export function setPlacedMarks(list: readonly PlacedMark[]): void {
  placed = list;
}
export function placedMarks(): readonly PlacedMark[] {
  return placed;
}
/** The drawn mark of a thing ('item:<uid>' / 'guest:<id>'), or null. */
export function placedMarkOf(thing: string): PlacedMark | null {
  for (const p of placed) if (p.thing === thing) return p;
  return null;
}
