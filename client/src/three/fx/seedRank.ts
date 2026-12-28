// The rank marks shared by the seed pictures (fx/seedPodCharms3d.ts, dev bake) and the trees on the land (blocks/seedTrees3d.ts). Light: no three.js.
import type { Rank } from '@pixel-hotel/shared';

/** The rank marks of a seed pip, the same four words as blocks and clothes (none / sheen / twinkle / radiant):
 *  rare = a silver collar under the sprout + a glint; ultra rare = golden leaves and a double gold collar + a glint; legendary = that, a light
 *  in its heart and golden claws that hold it. */
export interface SeedMarks {
  glints: ('white' | 'gold')[];
  sheen: boolean;
  collar: boolean;
  goldLeaves: boolean;
  glow: number;
  halo: boolean;
}
export function seedRankMarks(rank: Rank): SeedMarks {
  if (rank === 'rare') return { glints: ['white'], sheen: true, collar: false, goldLeaves: false, glow: 0, halo: false };
  if (rank === 'ultra_rare') return { glints: ['white'], sheen: true, collar: true, goldLeaves: true, glow: 0, halo: false };
  if (rank === 'legendary') return { glints: ['white'], sheen: true, collar: true, goldLeaves: true, glow: 0.22, halo: true };
  return { glints: [], sheen: false, collar: false, goldLeaves: false, glow: 0, halo: false };
}
