import { describe, expect, it } from 'vitest';
import { createNewPlayer } from './index.ts';
import { grantEarnedHats } from './hats.ts';
import { cryptPrizeLine, nextCryptPrize } from './nextCryptPrize.ts';
import { addSeen, enemyKey } from './seen.ts';

describe('the next crypt prize', () => {
  it('walks every prize, and each promise is what the game really gives', () => {
    let state = createNewPlayer(undefined, 0);
    const order: string[] = [];
    for (let next = nextCryptPrize(state.player); next; next = nextCryptPrize(state.player)) {
      order.push(next.id);
      expect(order.length).toBeLessThan(10);
      const short = next.left > 1 ? addSeen(state.player.seen, enemyKey(next.foe), next.left - 1, 1) : state.player.seen;
      expect(grantEarnedHats({ ...state, player: { ...state.player, seen: short } }, 1).player.wardrobe[next.id] ?? 0).toBe(0);
      state = grantEarnedHats({ ...state, player: { ...state.player, seen: addSeen(short, enemyKey(next.foe), 1, 1) } }, 1);
      expect(state.player.wardrobe[next.id]).toBe(1);
    }
    expect(order).toEqual(['skull_cap', 'knight_helm', 'pauldrons', 'ember_torch', 'dusk_wings', 'buckler']);
    // Traded away: a deed is given once, so the door never promises it again.
    expect(nextCryptPrize({ ...state.player, wardrobe: {} })).toBeNull();
  });

  it('says what is still needed', () => {
    expect(cryptPrizeLine({ foe: 'skeleton', left: 5 })).toBe('Defeat 5 more skeletons');
    expect(cryptPrizeLine({ foe: 'mimic', left: 1 })).toBe('Defeat 1 more mimic');
    expect(cryptPrizeLine({ foe: 'bone_king', left: 1 })).toBe('Defeat the Bone King');
    expect(cryptPrizeLine({ foe: 'bone_king', left: 2 })).toBe('Bone King: 2 more wins');
  });
});
