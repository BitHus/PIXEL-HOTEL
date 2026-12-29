import { CELLAR_BUILD_COST } from './config/player.ts';
import { CELLAR_SAVING_GEMS, MINE_CARD_RENOWN } from './config/staging.ts';
import { FELLED_KEY, seenCount } from './seen.ts';
import { stageStep, type StageId } from './staging.ts';
import type { Player } from './types.ts';

/** Present only timely introductions. The travel map and stall goods still use the full open list. */
export function timelyCards(due: readonly StageId[], used: readonly StageId[], p: Pick<Player, 'seen' | 'level'>, renown: number, harvested: boolean): StageId[] {
  const outside = used.includes('lake') || used.includes('mine') || seenCount(p.seen, FELLED_KEY) > 0;
  const cards = due.filter(id => {
    switch (id) {
      case 'lake': return harvested;
      case 'crypt': return outside;
      case 'mine': return renown >= MINE_CARD_RENOWN && p.level >= stageStep('mine').level;
      case 'tailor': return false; // Sela introduces clothes at her counter.
      case 'skills': return !used.includes('skills');
      default: return true;
    }
  });
  const skills = cards.indexOf('skills');
  if (skills > 0) cards.unshift(...cards.splice(skills, 1));
  return cards;
}

export function cellarSavingHint(gems: number): string | null {
  if (gems < CELLAR_SAVING_GEMS || gems >= CELLAR_BUILD_COST) return null;
  const left = CELLAR_BUILD_COST - gems;
  const { level, renown } = stageStep('cellar');
  return `Save ${left} more ${left === 1 ? 'gem' : 'gems'} for the cellar (${CELLAR_BUILD_COST} gems, level ${level}, ${renown} renown).`;
}
