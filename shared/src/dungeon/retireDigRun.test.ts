import { describe, expect, it } from 'vitest';
import { spawnDrops } from '../drops.ts';
import { createNewPlayer } from '../newPlayer.ts';
import type { GameState } from '../gameState.ts';
import { DIG_RUN_RETIRED_NOTICE, isOldDigRun, retireDigRun, startMine } from './bank.ts';
import { newCaveRun, newDigRun, newMineRun, type DungeonRun } from './run.ts';
import { addToBag } from './runBag.ts';
import { giveBasicTools } from '../toolNeed.ts';

// MINE CAVES slice 3 (docs/PLAN-MINE-CAVES.md 2, R2): an OLD dig-mine visit found in a save ends safely on load, nothing lost.
function level3(): GameState {
  const s = giveBasicTools(createNewPlayer(undefined, 1000), 'pickaxe');
  return { ...s, player: { ...s.player, level: 3, xp: 200 } };
}

/** An old dig run in progress, as a save holds it (JSON round trip): 5 copper + 2 iron in the bag, 3 copper on the floor, 12 run xp. */
function savedDigRun(): DungeonRun {
  const base = newDigRun({ seed: 77, xp: 200, gear: [], potions: 1 });
  const bag = addToBag(base.bag, [
    { item: 'copper_ore', qty: 5 },
    { item: 'iron_ore', qty: 2 },
  ]).bag;
  const drops = spawnDrops({ x: base.player.x, y: base.player.y }, [{ item: 'copper_ore', qty: 3 }], 1).drops;
  const run: DungeonRun = { ...base, bag: { ...bag, gems: 4 }, drops, xpGained: 12, timeMs: 90_000, player: { ...base.player, xp: 212 } };
  return JSON.parse(JSON.stringify(run)) as DungeonRun;
}

describe('retireDigRun (an old dig visit in a save)', () => {
  it('banks the bag AND the floor drops (no half-ore rule), keeps the run xp, clears the run, writes mine_bank', () => {
    const s0 = { ...level3(), run: savedDigRun() };
    expect(isOldDigRun(s0.run)).toBe(true);
    const copper0 = s0.player.materials.copper_ore ?? 0;
    const iron0 = s0.player.materials.iron_ore ?? 0;
    const gems0 = s0.player.wallet.gems;
    const { state, retired } = retireDigRun(s0, 5000);
    expect(retired).toBe(true);
    expect(state.run).toBeNull();
    expect(state.player.materials.copper_ore).toBe(copper0 + 8);
    expect(state.player.materials.iron_ore).toBe(iron0 + 2);
    expect(state.player.wallet.gems).toBe(gems0 + 4);
    expect(state.player.xp).toBeGreaterThanOrEqual(s0.player.xp + 12); // + Book xp for first finds
    expect(state.player.potions).toBe(s0.player.potions + 1);
    expect(state.ledger.at(-1)).toMatchObject({ reason: 'mine_bank', at: 5000 });
    expect(DIG_RUN_RETIRED_NOTICE).toMatch(/kept/);
  });

  it('ends a rock-mine visit from before the dig mine too (no `dig`): bag, floor drops, xp and potions kept, a new mine run may start', () => {
    const rock = newMineRun({ seed: 7, visit: 1, xp: 200, gear: [], potions: 2 });
    const { drops } = spawnDrops({ x: rock.player.x, y: rock.player.y }, [{ item: 'copper_ore', qty: 3 }], 1);
    const run = JSON.parse(JSON.stringify({ ...rock, bag: { ...addToBag(rock.bag, [{ item: 'copper_ore', qty: 5 }]).bag, gems: 4 }, drops, xpGained: 12 })) as DungeonRun;
    expect(run.dig).toBeUndefined();
    const s0 = { ...level3(), run };
    const { state, retired } = retireDigRun(s0, 5000);
    expect(retired).toBe(true);
    expect(state.run).toBeNull();
    expect(state.player.materials.copper_ore).toBe((s0.player.materials.copper_ore ?? 0) + 8);
    expect(state.player.wallet.gems).toBe(s0.player.wallet.gems + 4);
    expect(state.player.potions).toBe(s0.player.potions + 2);
    expect(state.player.xp).toBeGreaterThanOrEqual(s0.player.xp + 12);
    expect(startMine(state, 9)).not.toBeNull();
  });

  it('leaves cave runs, crypt runs, finished runs and no run alone', () => {
    const s = level3();
    const cave = newCaveRun({ seed: 3, xp: 0, gear: [], potions: 0 });
    for (const run of [null, cave, { ...savedDigRun(), status: 'left' as const }]) {
      const st = { ...s, run };
      expect(isOldDigRun(run)).toBe(false);
      expect(retireDigRun(st, 1).state).toBe(st);
    }
  });

  it('the mine is switched on: a new visit is a cave run', () => {
    const r = startMine(level3(), 9)!;
    expect(r.run.dig?.cave).toBe(true);
    expect(isOldDigRun(r.run)).toBe(false);
  });
});
