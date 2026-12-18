// F5-10 OLD-HAND START: open everything for a new staged save, undo only for that choice; nothing else moves.
import { describe, expect, it } from 'vitest';
import type { GameState } from './gameState.ts';
import { createNewPlayer } from './newPlayer.ts';
import { oldHandOffer, startOldHand, undoOldHand } from './oldHand.ts';
import { stageView } from './staging.ts';

const game = (): GameState => createNewPlayer(undefined, 0);

describe('old-hand start (F5-10)', () => {
  it('a new staged save can skip: everything opens, wallet, bag and ledger stay', () => {
    const s = game();
    expect(oldHandOffer(s)).toBe(true);
    const next = startOldHand(s)!;
    expect(next.player.staged).toBe(false);
    expect(next.player.oldHand).toBe(true);
    expect(next.player.wallet).toBe(s.player.wallet);
    expect(next.player.materials).toBe(s.player.materials);
    expect(next.items).toBe(s.items);
    expect(oldHandOffer(next)).toBe(false);
    expect(startOldHand(next)).toBeNull();
    expect(stageView(next).staged).toBe(false);
  });
  it('the undo stages the save again, only after the old-hand choice', () => {
    const s = game();
    expect(undoOldHand(s)).toBeNull();
    const back = undoOldHand(startOldHand(s)!)!;
    expect(back.player.staged).toBe(true);
    expect('oldHand' in back.player).toBe(false);
    expect(oldHandOffer(back)).toBe(true);
  });
  it('an older save (no staged field) is never offered and never staged', () => {
    const s = game();
    const { staged: _x, ...player } = s.player;
    const old = { ...s, player } as GameState;
    expect(oldHandOffer(old)).toBe(false);
    expect(startOldHand(old)).toBeNull();
    expect(undoOldHand(old)).toBeNull();
  });
});
