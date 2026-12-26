// MINE LIFT (docs/PLAN-MINE-CAVES.md slice 4, SAVE 53): Player.mineDeepest, the backfill, startMine at a reached lift depth, finishRun records the depth.
import { describe, expect, it } from 'vitest';
import { SAVE_VERSION } from '../config.ts';
import type { GameState } from '../gameState.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { MIGRATIONS, readSave } from '../save.ts';
import { finishRun, liftDepths, noteMineDepth, startMine } from './bank.ts';
import { seededRng } from '../rng.ts';
import { step } from './step.ts';
import { giveBasicTools } from '../toolNeed.ts';

function level3(deepest = 1): GameState {
  const s = giveBasicTools(createNewPlayer(undefined, 1000), 'pickaxe');
  return { ...s, player: { ...s.player, level: 3, xp: 200, mineDeepest: deepest } };
}

/** A save text of `version` without mineDeepest (as written before SAVE 53). */
function oldText(version: number, mineVisits: number): string {
  const s = giveBasicTools(createNewPlayer(undefined, 5), 'pickaxe');
  const { mineDeepest: _d, ...player } = s.player;
  return JSON.stringify({ version, savedAt: 5, state: { ...s, player: { ...player, mineVisits } } });
}

describe('SAVE 53 (52 -> 53, the mine lift)', () => {
  it('is the current version with a migration', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(53);
    expect(MIGRATIONS[52]).toBeTypeOf('function');
  });

  it('a new game starts at deepest 1', () => {
    expect(giveBasicTools(createNewPlayer(undefined, 0), 'pickaxe').player.mineDeepest).toBe(1);
  });

  it('backfills 4 for veterans (10+ visits), else 1; nothing else changes', () => {
    for (const [visits, want] of [[0, 1], [9, 1], [10, 4], [25, 4]] as const) {
      const r = readSave(oldText(52, visits));
      if (!r.ok) throw new Error(r.problem);
      expect(r.migrated).toBe(true);
      expect(r.state.player.mineDeepest).toBe(want);
      expect(r.state.player.mineVisits).toBe(visits);
    }
    const kept = MIGRATIONS[52]!({ player: { mineVisits: 30, mineDeepest: 7 } }) as { player: { mineDeepest: number } };
    expect(kept.player.mineDeepest).toBe(7);
  });
});

describe('the lift', () => {
  it('offers 1 always, 4 and 7 only once reached', () => {
    expect(liftDepths({ mineDeepest: 1 })).toEqual([1]);
    expect(liftDepths({ mineDeepest: 3 })).toEqual([1]);
    expect(liftDepths({ mineDeepest: 4 })).toEqual([1, 4]);
    expect(liftDepths({ mineDeepest: 10 })).toEqual([1, 4, 7]);
    expect(liftDepths({})).toEqual([1]);
  });

  it('startMine starts at a reached lift depth (free), refuses others', () => {
    expect(startMine(level3(1), 9, 4)).toBeNull();
    expect(startMine(level3(10), 9, 5)).toBeNull();
    const s = level3(7);
    const r = startMine(s, 9, 7)!;
    expect(r.run.floor).toBe(7);
    expect(r.run.dig?.cave).toBe(true);
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    expect(startMine(s, 9)!.run.floor).toBe(1);
  });

  it('noteMineDepth only raises, capped at the deepest floor', () => {
    const s = level3(4);
    expect(noteMineDepth(s, 3)).toBe(s);
    expect(noteMineDepth(s, 5).player.mineDeepest).toBe(5);
    expect(noteMineDepth(s, 99).player.mineDeepest).toBe(10);
  });

  it('finishRun records the depth the visit reached (also after leaving at once)', () => {
    const s = level3(4);
    const started = startMine(s, 9, 4)!;
    const run = { ...started.run, floor: 6 };
    const left = step(run, [{ t: 'leave' }], 0, seededRng(1));
    const home = finishRun(started.state, left, 5)!;
    expect(home.player.mineDeepest).toBe(6);
  });
});
