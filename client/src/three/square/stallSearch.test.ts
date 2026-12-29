import { expect, it } from 'vitest';
import { createNewPlayer, squareView } from '@pixel-hotel/shared';
import { stallSearch } from './stallSearch.ts';

it('finds packs by name at Chip & Chisel and keeps their odds cards separate from loose goods', () => {
  const stall = squareView(createNewPlayer(undefined, 0)).stalls.find(s => s.id === 'chip_chisel')!;
  const result = stallSearch(stall.rows, ' Rare Blocks PACK ');
  expect(result.packs.map(p => p.id)).toEqual(['rare_blocks']);
  expect(result.goods).toEqual([]);
  expect(stallSearch(stall.rows, 'absent')).toEqual({ goods: [], packs: [] });
  expect(stallSearch(stall.rows, '').goods.every(r => r.kind !== 'packs')).toBe(true);
});
