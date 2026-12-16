import { DUSK_WINGS_KINGS, EMBER_TORCH_KINGS, MINER_CAP_VISITS, ORE_HOD_VISITS, enemyKey, getClothing, seenCount, type SeenMap } from '@pixel-hotel/shared';

/** The trophy reads the tapping player's own deeds, even in a visited room. */
export function skullTrophyLine(seen: SeenMap): string {
  const wins = seenCount(seen, enemyKey('bone_king'));
  const tally = 'Your Bone King wins: ' + wins + '. ';
  const next = [[1, 'knight_helm'], [EMBER_TORCH_KINGS, 'ember_torch'], [DUSK_WINGS_KINGS, 'dusk_wings']] as const;
  for (const [needed, id] of next) {
    if (wins < needed) return tally + (needed - wins) + ' more for ' + getClothing(id)!.name + '.';
  }
  return tally + 'The crown fears you.';
}

/** A visit counts on mine entry, regardless of how the expedition ends. */
export function pickRackLine(visits: number): string {
  const tally = 'Your mine visits: ' + visits + '. ';
  const next = [[MINER_CAP_VISITS, 'miner_lamp_cap'], [ORE_HOD_VISITS, 'ore_hod']] as const;
  for (const [needed, id] of next) {
    if (visits < needed) return tally + (needed - visits) + ' more for ' + getClothing(id)!.name + '.';
  }
  return tally + 'You know every seam.';
}
