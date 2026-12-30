// R21-CELLAR-1a THE FIRST VISIT IS NOT EMPTY (vault 'Herberg, keuken en kelder opnieuw' 3): once per save, a cellar gets one RIPE and one
// young brown cap on its loam (farm.ts isCellarLoam) and the bag gets CELLAR_FIRST_SPORES brown cap spores, so the first visit has
// something to punch at once and a mushroom to come back for. One ledger entry ('start', note 'cellar sprouts'); marked in Player.seen
// ('cellar:sprouts', the cellarFurnishing.ts pattern: no new field, no SAVE bump). Every player has a cellar from the start (30 Dec), so it waits until
// the player stands in it. No free loam cell: the two mushrooms go into the bag
// instead (same entry). Runs after furnishCellar (that one only furnishes a cellar without plants). Pure.
import { CELLAR_FIRST_SPORES } from './config.ts';
import { cellarLoamCells, plantProblem, seedGrowMs } from './farm.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { blockKey, type Plant } from './room.ts';
import { addSeen, isSeen } from './seen.ts';
import type { MaterialId, SeedId } from './types.ts';

const MARK = 'cellar:sprouts';
/** The dark crop of the first visit (the rare 20-minute mushroom; a common cellar mushroom needs a new item id = a SAVE bump, OPEN). */
export const CELLAR_FIRST_SEED: SeedId & MaterialId = 'brown_cap_seed';
const CROP: MaterialId = 'brown_cap';
/** The young one is ready this long after the first visit. */
export const CELLAR_YOUNG_READY_MS = 2 * 60_000;

/** True once the first-visit sprouts were given (or this save has no cellar yet: false). */
export function cellarSproutsGiven(state: Pick<GameState, 'player'>): boolean {
  return isSeen(state.player.seen, MARK);
}

/** Plants the first-visit mushrooms and gives the spores, once per save. Unchanged without a cellar, or when already given. */
export function plantCellarSprouts(state: GameState, at: number): GameState {
  const { player } = state;
  if (player.cellarRoomId === undefined || isSeen(player.seen, MARK)) return state;
  const room = state.rooms.find((r) => r.id === player.cellarRoomId);
  if (!room || room.kind !== 'cellar' || room.ownerId !== player.id || state.currentRoomId !== room.id) return state;
  const ctx = { standing: [], from: null };
  const free = cellarLoamCells(room).filter(({ c, r }) => plantProblem(room, state.items, c, r, ctx, undefined, CELLAR_FIRST_SEED) === null);
  const grow = seedGrowMs(CELLAR_FIRST_SEED);
  const plants: Plant[] = [
    { seed: CELLAR_FIRST_SEED, plantedAt: at - grow, readyAt: at },
    { seed: CELLAR_FIRST_SEED, plantedAt: at + CELLAR_YOUNG_READY_MS - grow, readyAt: at + CELLAR_YOUNG_READY_MS },
  ];
  const placed = plants.slice(0, free.length);
  const toBag = plants.length - placed.length;
  const gift = applyChange(state, { reason: 'start', materials: { [CELLAR_FIRST_SEED]: CELLAR_FIRST_SPORES, ...(toBag > 0 ? { [CROP]: toBag } : {}) }, note: 'cellar sprouts' }, at);
  if (!gift) return state;
  const grown = { ...room.plants };
  placed.forEach((p, k) => {
    const cell = free[k]!;
    grown[blockKey(cell.c, cell.r)] = p;
  });
  const seen = addSeen(gift.player.seen, MARK, 1, at);
  return { ...gift, player: { ...gift.player, seen }, rooms: gift.rooms.map((r) => (r.id === room.id ? { ...room, plants: grown } : r)) };
}
