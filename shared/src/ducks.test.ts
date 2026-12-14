import { describe, expect, it } from 'vitest';
import { duckFood, feedDucks } from './ducks.ts';
import { createNewPlayer } from './newPlayer.ts';

const fresh = (materials: Record<string, number>) => {
  const s = createNewPlayer();
  return { ...s, player: { ...s.player, materials } };
};

describe('feedDucks', () => {
  it('takes one grain through the ledger and gives nothing back', () => {
    const s = fresh({ barley: 2, turnip: 3 });
    const r = feedDucks(s, 1)!;
    expect(r.food).toBe('barley');
    expect(r.state.player.materials).toEqual({ barley: 1, turnip: 3 });
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    expect(r.state.player.xp).toBe(s.player.xp);
    expect(r.state.ledger.at(-1)!.reason).toBe('feed');
  });

  it('takes a seed grain when there is no barley, and refuses with neither', () => {
    expect(duckFood({ barley_seed: 1 })).toBe('barley_seed');
    expect(feedDucks(fresh({ turnip: 5 }), 1)).toBeNull();
  });
});
