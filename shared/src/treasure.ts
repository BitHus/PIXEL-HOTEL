// RB11 SHOW THE TREASURE (docs/RESEARCH-COLLECT-20DEC.md step 2): the player picks ONE treasure (a jewel block, the Sevenfold or a
// legendary block) from its Book card; it shows as one line on the own player card, so others in the square see it. Player.treasure
// (optional, no SAVE bump) only names the choice: the card shows it while the save still HOLDS it (in the bag, on a showcase such as the
// Jewel Plinth, or as a block in a room). The client owns the bag, so a cheater can fake it: looks only, never a ranking or a contest.
// Pure.
import { BLOCK_TYPES } from './blockTypes.ts';
import type { GameState } from './gameState.ts';
import { isJewelBlock } from './jewels.ts';
import type { MaterialId, Rank } from './types.ts';

/** True for a thing that may be the card's treasure: the six jewels, the Sevenfold, and every legendary block (Hearthstar, Moonwell). */
export function isTreasureId(id: unknown): id is string {
  if (typeof id !== 'string') return false;
  if (isJewelBlock(id)) return true;
  return BLOCK_TYPES.some((b) => b.id === id && b.rank === 'legendary');
}

/** The treasure's name and rank (block data, never the save), or null for an id that is no treasure. */
export function treasureInfo(id: unknown): { id: string; name: string; rank: Rank } | null {
  if (!isTreasureId(id)) return null;
  const b = BLOCK_TYPES.find((x) => x.id === id);
  return b ? { id: b.id, name: b.name, rank: b.rank } : null;
}

/** True while the save holds `id`: in the bag, on a placed or packed showcase (plinth, curio shelf), or as a block in any room. */
export function treasureHeld(state: Pick<GameState, 'player' | 'items' | 'rooms'>, id: string): boolean {
  if ((state.player.materials?.[id as MaterialId] ?? 0) > 0) return true;
  if ((state.items ?? []).some((i) => (i.shown?.ids ?? []).includes(id))) return true;
  return (state.rooms ?? []).some((r) => Object.values(r.blocks ?? {}).some((st) => (st ?? []).some((b) => b.id === id)));
}

/** The card's treasure: the chosen one while it is a treasure and still held, else null (a sold, broken or spent one simply drops off). */
export function cardTreasure(state: Pick<GameState, 'player' | 'items' | 'rooms'>): string | null {
  const id = state.player.treasure;
  return isTreasureId(id) && treasureHeld(state, id) ? id : null;
}

/** The choice: `id` (a held treasure) or null (none). Null result = refused (not a treasure, or not held); the state is unchanged then. */
export function chooseTreasure<S extends Pick<GameState, 'player' | 'items' | 'rooms'>>(state: S, id: string | null): S | null {
  if (id === null) {
    if (state.player.treasure === undefined) return state;
    const { treasure: _gone, ...player } = state.player;
    return { ...state, player: player as S['player'] };
  }
  if (!isTreasureId(id) || !treasureHeld(state, id)) return null;
  return { ...state, player: { ...state.player, treasure: id } };
}
