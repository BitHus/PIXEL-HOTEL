// TRY NEXT, places (27 DEC, owner: the game must show as many sides of itself as possible): the ways to play a new save has open but never
// tried. Pure: the staged-discovery view and two device facts in, a list out (the pillars first, then the own room, then online).
import { isBlockSeed } from './blocks.ts';
import { isSpliceable } from './seeds.ts';
import type { StageView } from './staging.ts';
import type { SeedId } from './types.ts';

export const EXPLORE_PLACES = ['splice', 'lake', 'crypt', 'mine', 'beach', 'hotel', 'online'] as const;
export type ExplorePlace = (typeof EXPLORE_PLACES)[number];

/** Title and one line per place. The free tools: toolNeed.ts BASIC_TOOL. */
export const EXPLORE_TEXT: Readonly<Record<ExplorePlace, { title: string; why: string }>> = {
  splice: { title: 'Mix two seeds', why: 'Plant a block seed. Try another kind on the sprout for blocks or a new seed.' },
  lake: { title: 'Go fishing in the park', why: 'Tap water. Choose Take it for a free rod or Hold rod to use yours.' },
  crypt: { title: 'Fight in the crypt', why: 'At the door, choose Take it for a free sword or Hold sword to use yours.' },
  mine: { title: 'Dig in the mine', why: 'At the door, choose Take it for a free pickaxe. Your own comes into your hand by itself.' },
  beach: { title: 'Walk to South Beach', why: 'Finds wash up on the sand. Go through the south arch of the square.' },
  hotel: { title: 'See your own room', why: 'You have a room in the Grand Hotel. Furnish it your way.' },
  online: { title: 'Meet other players', why: 'They walk on the castle square and in the Grand Hotel.' },
};

/** What to offer now. `canMix` = firstMix below. `roomSeen` = stood in the own hotel room before; `canGoOnline` = this page can go online and the player is not yet. */
export function explorePlaces(stage: StageView, has: { roomSeen: boolean; canGoOnline: boolean; canMix?: boolean; beachSeen?: boolean }): ExplorePlace[] {
  if (!stage.staged) return []; // an older save knows its way
  return EXPLORE_PLACES.filter((p) => {
    if (p === 'splice') return has.canMix === true && stage.open.includes('land');
    if (p === 'hotel') return !has.roomSeen;
    if (p === 'beach') return has.beachSeen === false; // undefined = no town or unknown: not offered
    if (p === 'online') return has.canGoOnline;
    return stage.open.includes(p) && !(stage.used ?? []).includes(p);
  });
}

/** Offer the first splice only with two different, spliceable block seeds. */
export function firstMix(bag: Readonly<Record<string, number | undefined>>, found: readonly string[] | undefined): boolean {
  if (found?.length) return false;
  let kinds = 0;
  for (const [id, n] of Object.entries(bag)) {
    if ((n ?? 0) <= 0 || !isBlockSeed(id) || !isSpliceable(id as SeedId)) continue;
    if (++kinds === 2) return true;
  }
  return false;
}
