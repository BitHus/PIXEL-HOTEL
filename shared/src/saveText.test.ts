// PERF 17 DEC: toSaveText caches each ledger entry's JSON; the text must stay EXACTLY JSON.stringify({ version, savedAt, state }).
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { SAVE_VERSION } from './config.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { readSave, toSaveText } from './save.ts';
import type { GameState } from './gameState.ts';

const plain = (state: GameState, at: number): string => JSON.stringify({ version: SAVE_VERSION, savedAt: at, state });

describe('toSaveText (ledger text cache)', () => {
  it('equals plain JSON.stringify for a new game, after changes and after re-use of cached entries', () => {
    let s = createNewPlayer(undefined, 0);
    expect(toSaveText(s, 5)).toBe(plain(s, 5));
    for (let i = 1; i < 60; i++) {
      s = applyChange(s, { reason: 'debug', materials: { dirt: i % 3 }, note: `n${i}` }, i)!;
      expect(toSaveText(s, i)).toBe(plain(s, i));
    }
    expect(readSave(toSaveText(s, 99)).ok).toBe(true);
  });

  it('a player text that looks like the ledger slot changes nothing', () => {
    const s0 = createNewPlayer(undefined, 0);
    const trick = '"ledger":"\u0001pb-ledger\u0001"';
    const s = { ...s0, player: { ...s0.player, name: trick, innName: `x\u0001pb-ledger\u0001` } };
    expect(toSaveText(s, 1)).toBe(plain(s, 1));
  });

  it('property: any ledger of plain entries gives the plain text', () => {
    const base = createNewPlayer(undefined, 0);
    const entry = fc.record({ id: fc.nat(), at: fc.nat(), playerId: fc.nat(), reason: fc.constant('debug'), goldDelta: fc.integer(), note: fc.option(fc.string(), { nil: undefined }) });
    fc.assert(
      fc.property(fc.array(entry, { maxLength: 30 }), fc.nat(), (entries, at) => {
        const s = { ...base, ledger: entries } as unknown as GameState;
        expect(toSaveText(s, at)).toBe(plain(s, at));
        expect(toSaveText(s, at)).toBe(plain(s, at)); // second time from the cache
      }),
      { numRuns: 200 },
    );
  });
});
