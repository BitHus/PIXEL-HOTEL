// OLD CLIENT GUARD (17 Dec): the ids save repair (saveRepair.ts) checks and DROPS when it does not know them: furniture types, blocks, seeds
// (room and realm plants) and tree kinds. An older build that opens a save with a newer id loses it and saves over the newer save, so a new id
// here needs a SAVE_VERSION bump (an older build then refuses the save as 'too_new'). saveIds.test.ts pins the list per version. Pure.

import { BLOCK_TYPES } from './blockTypes.ts';
import { FURNITURE_TYPES } from './furniture.ts';
import { MATERIAL_TYPES } from './materials.ts';
import { TREE_DATA } from './treeData.ts';

/** Every id saveRepair keeps, by kind ('block:granite', 'seed:granite_seed', ...), sorted. */
export function repairKnownIds(): string[] {
  const ids = [
    ...FURNITURE_TYPES.map((t) => `furniture:${t.id}`),
    ...BLOCK_TYPES.map((b) => `block:${b.id}`),
    ...MATERIAL_TYPES.filter((m) => m.group === 'seed').map((m) => `seed:${m.id}`),
    ...TREE_DATA.map((t) => `tree:${t.id}`),
  ];
  return [...new Set(ids)].sort();
}

/** A short fingerprint of an id list (FNV-1a 32 bit over the ids joined by newlines, hex) plus its length. */
export function idsFingerprint(ids: readonly string[]): string {
  let h = 0x811c9dc5;
  const text = ids.join('\n');
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${ids.length}:${h.toString(16).padStart(8, '0')}`;
}
