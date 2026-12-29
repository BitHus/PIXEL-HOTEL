// THE FIRST FIVE MINUTES (29 Dec): a new player starts without typing (the maker comes with a name in it) and can change that name later in Settings.
// Pure; the name rules themselves are clothing.ts cleanDisplayName.
import { cleanDisplayName, defaultTavernName } from './clothing.ts';
import type { GameState } from './gameState.ts';

/** Names the maker suggests: short enough for the board over the hearth, and nobody who already lives in the town. */
export const SUGGESTED_NAMES: readonly string[] = [
  'Acorn', 'Alder', 'Barley', 'Birch', 'Bramble', 'Briar', 'Bracken', 'Brook', 'Bumble', 'Clover',
  'Dandelion', 'Dapple', 'Ember', 'Fable', 'Fennel', 'Fern', 'Ginger', 'Hazel', 'Heather', 'Hopkin',
  'Ivy', 'Juniper', 'Kettle', 'Lark', 'Maple', 'Marigold', 'Merry', 'Mossy', 'Nettle', 'Nutmeg',
  'Oakley', 'Pepper', 'Pippin', 'Plum', 'Poppy', 'Robin', 'Rowan', 'Saffron', 'Sorrel', 'Teasel',
  'Thimble', 'Thistle', 'Tumble', 'Willow', 'Wren', 'Yarrow',
];

/** A name to start with; never `not` (the one shown now), so 'Surprise me' always changes it. */
export function suggestDisplayName(rng: () => number, not = ''): string {
  const names = SUGGESTED_NAMES.filter((n) => n !== not);
  return names[Math.min(names.length - 1, Math.floor(rng() * names.length))]!;
}

/**
 * The player takes another name. A tavern still called after the old name follows; a tavern name of its own stays. Nothing else changes (the land
 * keeps its own seed, the public name online is the account's). Null = not a name, or the name it already is.
 */
export function renamePlayer(state: GameState, typed: string): GameState | null {
  const name = cleanDisplayName(typed);
  const p = state.player;
  if (!name || name === p.name) return null;
  const follows = p.innName.trim() === '' || p.innName === defaultTavernName(p.name);
  return { ...state, player: { ...p, name, innName: follows ? defaultTavernName(name) : p.innName } };
}
