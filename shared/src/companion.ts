// L2c THE CARNIVAL PET THAT FOLLOWS YOU (L14c / L14d: a legendary, cosmetic tiny companion; no stats). The pet stays a bag item
// (Player.materials, tradeable like every item); Player.companion only says which one walks with you. Out = it follows the own avatar
// (client three/pet/); put away = back in the bag only (it never left it). A pet you no longer own is never shown. Pure; nothing in the
// wallet, bag or ledger moves. Optional field, no SAVE bump (a save without it = nobody out).
import { COMPANION_PET_IDS } from './config.ts';
import type { GameState } from './gameState.ts';
import type { MaterialId, Player } from './types.ts';

/** True for a follower pet: the three of the carnival and the earned ones (config COMPANION_PET_IDS). */
export const isCompanionPet = (id: string): boolean => COMPANION_PET_IDS.includes(id);

/** How many of this pet the bag holds. */
const owned = (player: Player, id: string): number => player.materials[id as MaterialId] ?? 0;

/** The pet that walks with this player now: the chosen one while the bag still holds it, else null. */
export function companionOf(player: Player): string | null {
  const id = player.companion;
  return typeof id === 'string' && isCompanionPet(id) && owned(player, id) > 0 ? id : null;
}

/** The pet that walks with you now (companionOf the save's player). */
export const companionOut = (state: GameState): string | null => companionOf(state.player);

/** Lets a pet out (an id) or puts it away (null). Null = refused: not a follower pet, not in the bag, or nothing to change. */
export function setCompanion(state: GameState, id: string | null): GameState | null {
  if (id === null) {
    if (state.player.companion === undefined) return null;
    const { companion: _gone, ...player } = state.player;
    return { ...state, player };
  }
  if (!isCompanionPet(id) || owned(state.player, id) <= 0 || state.player.companion === id) return null;
  return { ...state, player: { ...state.player, companion: id } };
}
