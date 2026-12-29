import { PALETTE, RANK_COLORS, RANKS } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { applyRankColors, RANKS_3D } from './rank.ts';

it('the 3D game gets a colour for every rank above common, and common keeps its panel colour', () => {
  const set = new Map<string, string>();
  applyRankColors({ style: { setProperty: (k: string, v: string) => void set.set(k, v) } } as unknown as HTMLElement, RANKS_3D);
  expect([...set.keys()].sort()).toEqual(RANKS.filter((r) => r !== 'common').map((r) => `--rank-${r}`).sort());
  for (const r of RANKS_3D) expect(set.get(`--rank-${r}`)).toBe(PALETTE[RANK_COLORS[r]]);
});
