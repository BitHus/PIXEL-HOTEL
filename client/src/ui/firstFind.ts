// THE FIRST FIND: which finds get their name and picture once (three/game/firstFind3d.ts). What a thing makes is NOT said there (owner 31 Dec: that is
// already in the Book); the item card's 'Used in' and the Book keep it.
import { getMaterialType, isMaterialId } from '@pixel-hotel/shared';

/** A thing you find in the world: no dish, drink, ticket or furniture. */
export function isFind(id: string): boolean {
  if (!isMaterialId(id)) return false;
  const { group } = getMaterialType(id);
  return group !== 'food' && group !== 'drink' && !id.endsWith('_ticket');
}

/** A Book entry younger than this (ms) is the find itself (the bag is filled before the chip shows). */
const JUST_FOUND_MS = 15_000;

/** Never held before, or only since a moment ago. */
export function isFirstFind(entry: { firstSeenAt: number } | undefined, now: number): boolean {
  return !entry || now - entry.firstSeenAt < JUST_FOUND_MS;
}

/** Finds that had their line (or need none) since the page opened. */
const told = new Set<string>();

/** True the first time this id is asked for; from then on it counts as told. */
export function tellOnce(id: string): boolean {
  if (told.has(id)) return false;
  told.add(id);
  return true;
}
