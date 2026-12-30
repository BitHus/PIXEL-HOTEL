// The furniture types of the wall trophies (fishTrophy.ts), one per species of fish.json, made here and not by hand: a new fish brings its trophy along.
import { TROPHY_BIG_CM } from './config/fishShow.ts';
import { FISH_TYPES } from './fish.ts';
import type { FurnitureType } from './types.ts';

const PREFIX = 'bigcatch_';
export const fishTrophyId = (fish: string): string => PREFIX + fish;
export const isFishTrophy = (typeId: string): boolean => typeId.startsWith(PREFIX);
/** The species of a wall trophy; null for every other piece. */
export const trophyFishOf = (typeId: string): string | null => (isFishTrophy(typeId) ? typeId.slice(PREFIX.length) : null);

/** The code picture behind the real one (tools/trophy-icons.py) has the fish's colours the other way round: no other wall fish looks like that. */
export const FISH_TROPHY_TYPES: readonly FurnitureType[] = FISH_TYPES.map((f): FurnitureType => {
  const big = (f.maxCm ?? 0) >= TROPHY_BIG_CM;
  const w = big ? 64 : 48;
  return {
    id: fishTrophyId(f.id), name: `${f.name} trophy`, category: 'lake_furniture', theme: 'lake', placeIn: 'both', appeal: 0, w, d: 6, height: big ? 45 : 34,
    blocks: false, sittable: false, surface: false, onSurface: false, wall: true, placeFree: true, show: 'trophy', showFish: f.id, facings: ['down'],
    standPoint: { dx: 0, dy: 24 }, seats: [], baseValue: 0, rank: f.rank, inCatalog: false, noDrop: true,
    icon: { shape: 'fish', colors: [...f.icon.colors.slice(0, 2).reverse(), 'gold'] }, art: { boxes: [{ dx: 2 - w / 2, dy: 0, w: w - 4, d: 4, z: 6, h: big ? 35 : 24, color: 3 }] },
  };
});
