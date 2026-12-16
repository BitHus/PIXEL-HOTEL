import { addSeen, createNewPlayer, enemyKey, grantEarnedHats, type RunBag } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { newCryptWearables, skullTrophyHint } from './cryptRewards.ts';

describe('crypt results', () => {
  it('only shows a newly granted Knight helm, even if the run bag was lost', () => {
    const state = createNewPlayer(undefined, 0);
    const before = state.player;
    const seen = addSeen(before.seen, enemyKey('bone_king'), 1, 10);
    const killed = { ...before, seen };
    const after = grantEarnedHats({ ...state, player: killed }, 10).player;
    expect(newCryptWearables(before, killed)).toEqual([]);
    expect(newCryptWearables(before, after)).toEqual(['knight_helm']);
    expect(newCryptWearables(after, after)).toEqual([]);
    expect(newCryptWearables({ wardrobe: {}, seen: after.seen }, after)).toEqual([]);
    expect(newCryptWearables(null, after)).toEqual([]);
  });

  it('uses banked ingredients once and includes supplies already at home', () => {
    const bag: RunBag = { gold: 0, gems: 0, slots: [{ kind: 'material', id: 'bone_dust', qty: 3 }] };
    expect(skullTrophyHint(bag, { bone_dust: 3 })).toContain('5 bone dust and 1 rusty buckle');
    expect(skullTrophyHint(bag, { bone_dust: 8, rusty_buckle: 1 })).toContain('Workshop → Crafting');
    expect(skullTrophyHint({ ...bag, slots: [] }, { bone_dust: 8, rusty_buckle: 1 })).toBeNull();
    expect(skullTrophyHint({ ...bag, slots: [{ kind: 'material', id: 'coal', qty: 2 }] }, {})).toBeNull();
  });
});
