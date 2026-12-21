import { describe, expect, it } from 'vitest';
import { BLOCK_TYPES } from '@pixel-hotel/shared';
import { RARE_RANK_COLOR, rareFxOf, rarePulse } from './rareBlockFx.ts';

describe('rare blocks feel special (owner 7 Dec)', () => {
  it('common blocks get nothing, every rare+ block gets an emblem in its rank colour', () => {
    for (const b of BLOCK_TYPES) {
      const fx = rareFxOf(b.id);
      if (b.rank === 'common') expect(fx, b.id).toBeNull();
      else {
        expect(fx, b.id).not.toBeNull();
        expect(fx!.rankColor).toBe(RARE_RANK_COLOR[b.rank as 'rare']);
      }
    }
    expect(rareFxOf('not_a_block')).toBeNull();
  });
  it('the cinder block glows with ember cracks, breathes, gives off embers, has a night aura and a big break burst', () => {
    expect(rareFxOf('cinder_block')).toMatchObject({ rank: 'ultra_rare', emblem: 'glint', motes: 'embers', halo: true }); // B1: the Y crack is in its face
    expect(rareFxOf('cinder_block')!.pulseHz).toBeGreaterThan(0);
    expect(rareFxOf('cinder_block')!.burst).toBeGreaterThan(rareFxOf('glass')!.burst);
  });
  it('rare is steady and quiet (no motes, no aura), ultra rare is not', () => {
    const rare = rareFxOf('mossy_stone')!;
    expect(rare).toMatchObject({ motes: 'none', halo: false, pulseHz: 0 });
    expect(rarePulse(rare, 0, 1, 1)).toBe(rarePulse(rare, 3, 1, 1));
    const ultra = rareFxOf('quartz')!;
    const a = rarePulse(ultra, 0, 2, 3);
    const b = rarePulse(ultra, 0.7, 2, 3);
    expect(a).not.toBe(b);
    for (const t of [0, 0.3, 1.1, 2.9]) {
      expect(rarePulse(ultra, t, 2, 3)).toBeGreaterThanOrEqual(0.55);
      expect(rarePulse(ultra, t, 2, 3)).toBeLessThanOrEqual(1);
    }
  });
});
