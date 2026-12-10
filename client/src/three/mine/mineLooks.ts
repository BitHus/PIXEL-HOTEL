// 3D looks of the dig mine (data: mineLooks.json): a block look per mine kind (the room blocks' look builder, blocks/blockLooks.ts
// makeLook, so a new kind costs one optional data line) and the light of a cave type (its mineCaves.json light hint). Pure; no rules.
import { getMineBlock, isPaletteName, type CaveLight, type MineBlockId, type PaletteName } from '@pixel-hotel/shared';
import { makeLook, type BlockLook, type BlockLookEntry } from '../blocks/blockLooks.ts';
import type { DressTable } from './caveDress.ts';
import data from './mineLooks.json';

export interface CaveLightLook {
  color: PaletteName;
  intensity: number;
  /** Reach in blocks (world units). */
  range: number;
}

const KINDS = data.kinds as Readonly<Record<string, BlockLookEntry>>;
const LIGHTS = data.caveLight as Readonly<Record<string, { color: string; intensity: number; range: number } | null>>;
const cache = new Map<string, BlockLook>();

/** The look of a mine block kind (data line, else from its name, colours and rank). */
export function mineBlockLook(id: MineBlockId): BlockLook {
  let look = cache.get(id);
  if (!look) {
    const b = getMineBlock(id);
    look = makeLook(`mine_${id}`, b.name, b.colors, b.rank, KINDS[id]);
    cache.set(id, look);
  }
  return look;
}

/** MINE 10 Dec: the cave dressing table (mineLooks.json "dress", per mineCaves.json id; caveDress.ts dressPlan). */
export const CAVE_DRESS = data.dress as unknown as DressTable;

/** The light of a cave with this hint, or null (dark caves have none). */
export function caveLightLook(light: CaveLight): CaveLightLook | null {
  const l = LIGHTS[light];
  if (!l) return null;
  return { color: isPaletteName(l.color) ? l.color : 'orange', intensity: l.intensity, range: l.range };
}
