// SQ10 THE CASTLE GREAT HALL through the GameAPI: getCastle is read only (SQ-Q4: the hall pays nothing, changes nothing, shows no timer).
import { describe, expect, it } from 'vitest';
import { createNewPlayer, saveKey, toSaveText, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

const clock = (): number => Date.UTC(2026, 11, 9, 12);

function open(state: GameState) {
  const storage = memoryStorage({ [saveKey()]: toSaveText(state, 0) });
  return LocalGameAPI.open(storage, clock, () => 0.5).api;
}

describe('GameAPI getCastle', () => {
  it('a new staged save: the lectern waits for the Book; nothing in the wallet, bag or ledger moves', async () => {
    const api = open({ ...createNewPlayer(undefined, 0), playerCreated: true });
    const before = await api.getPlayer();
    const bagBefore = await api.getInventory();
    const v = await api.getCastle(0);
    expect(v.steward.shown && v.board.shown && v.herald.shown).toBe(true);
    expect(v.lectern.shown).toBe(false);
    const after = await api.getPlayer();
    expect(after.wallet).toEqual(before.wallet);
    expect(await api.getInventory()).toEqual(bagBefore);
    expect(JSON.stringify(v)).not.toMatch(/gem|gold|coin|ms|until|time/i);
  });

  it('an older save (not staged) sees the lectern', async () => {
    const s = { ...createNewPlayer(undefined, 0), playerCreated: true };
    const old = { ...s, player: { ...s.player, staged: undefined } } as unknown as GameState;
    const v = await open(old).getCastle(0);
    expect(v.lectern.shown).toBe(true);
  });
});
