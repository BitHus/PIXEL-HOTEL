// FCC2 DEED MOMENT (W8, 4 Dec): the first time the player STANDS ON THEIR OWN LAND a calm card says so, once per device. No reward, no gems,
// nothing in the save (device storage LAND_DEED_KEY, like the guide state). Pure: the client passes what it stored and where the avatar stands.
// The same "own land" test ticks the guide's land_walk step (guideV2.json, event land_entered; sent by client three/game/progress3d.ts).
import { GUIDE_V2_TEXT_MAX_WORDS } from './config.ts';
import { inWilds, type PlotLand } from './realm/plots.ts';
import { readingMs } from './text.ts';

export const LAND_DEED_TITLE = 'This land is yours';
export const LAND_DEED_LINE = 'Dig it, build on it, plant it. It stays the way you leave it.';
if (LAND_DEED_TITLE.split(/\s+/).length > GUIDE_V2_TEXT_MAX_WORDS) throw new Error('LAND_DEED_TITLE too long');

/**
 * Does the avatar stand on the player's OWN land? x, z = the body's middle in blocks (RealmBody). A gen 2 island: inside the claim
 * (the wilds round it are not yours); a gen 1 land has no wilds, all of it is yours. A position that is no number = no.
 */
export function onOwnLand(land: PlotLand, x: number, z: number): boolean {
  const cx = Math.floor(x);
  const cz = Math.floor(z);
  if (!Number.isFinite(cx) || !Number.isFinite(cz)) return false;
  return !inWilds(land, cx, cz);
}

/** Show the deed card now? Only on the own land and only when nothing was stored for it yet (any stored text = seen). */
export function landDeedDue(stored: string | null, onLand: boolean): boolean {
  return onLand && stored === null;
}

/** How long the card stays before it fades: reading pace of its title and line together (shared/src/text.ts). */
export function landDeedMs(): number {
  return readingMs(`${LAND_DEED_TITLE} ${LAND_DEED_LINE}`);
}
