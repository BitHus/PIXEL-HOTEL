// SURPRISE LADDER V4: the crypt run chest.
import { describe, expect, it } from 'vitest';
import { createNewPlayer } from '../newPlayer.ts';
import type { GameState } from '../gameState.ts';
import { seededRng } from '../rng.ts';
import { addSeen } from '../seen.ts';
import { runChestOdds, SURPRISE_TIERS } from '../surprise.ts';
import { firstSurprisePending, surpriseSeenKey } from '../surpriseGrant.ts';
import { finishRun } from './bank.ts';
import { allCachesOpen, openCache, startCacheFloor } from './caches.ts';
import type { DungeonRun } from './run.ts';
import { bagRunChest, runChestLine, runEndOf } from './runChest.ts';
import { openFinds } from '../closedFinds.ts';
import { step } from './step.ts';
import { testRun } from './testRun.ts';

/** The chest of a run, found and opened out of the bag. */
const found = (s: GameState, r: DungeonRun, rng: () => number, at: number) => {
  const g = bagRunChest(s, r, rng, at);
  const o = openFinds(g.state, [g.find!.id], at);
  return { find: g.find!, bagged: g.state, state: o.state, opened: o.opened[0]! };
};
const noRng = (): number => {
  throw new Error('no rng');
};
const run = (p: Partial<DungeonRun>): DungeonRun => ({ ...testRun({}), status: 'left', xpGained: 5, ...p });
const newcomer = (): GameState => createNewPlayer(undefined, 0);
const veteran = (): GameState => {
  const s = newcomer();
  return { ...s, player: { ...s.player, seen: addSeen(s.player.seen, surpriseSeenKey('crypt'), 1, 0) } };
};
const caches = { floor: 1, total: 2, opened: 2, kept: [] };

describe('run chest: how a run ended', () => {
  it('left, fell and the king; still going or a mine visit = none', () => {
    expect(runEndOf(run({ floor: 2 }))).toEqual({ how: 'left', floor: 2 });
    expect(runEndOf(run({ status: 'dead', floor: 3 }))).toEqual({ how: 'fell', floor: 3 });
    expect(runEndOf(run({ status: 'dead', floor: 3, bossDefeated: true }))).toEqual({ how: 'boss', floor: 3 });
    expect(runEndOf(run({ status: 'active' }))).toBeNull();
    expect(runEndOf(run({ place: 'mine' }))).toBeNull();
  });

  it('an Abandon on floor 1 gives none, whatever happened before it, and leaves the first-ever chest waiting', () => {
    const before: Partial<DungeonRun>[] = [{ xpGained: 0 }, { lastHitBy: 'slime' }, { xpGained: 3 }, { caches: { ...caches, opened: 1 } }];
    for (const p of before) {
      const quit = step({ ...testRun({}), ...p }, [{ t: 'abandon' }], 0, seededRng(1));
      expect(quit.status).toBe('dead');
      expect(runEndOf(quit)).toBeNull();
      for (const s of [veteran(), newcomer()]) expect(bagRunChest(s, quit, noRng, 1)).toEqual({ state: s, find: null });
    }
    expect(firstSurprisePending(newcomer().player, 'crypt')).toBe(true);
  });

  it('a death on floor 1 still gives bronze, also untouched by any count; an Abandon deeper counts as a fall there', () => {
    const fell = run({ status: 'dead', floor: 1, lastHitBy: null, xpGained: 0 });
    for (let seed = 1; seed <= 30; seed++) expect(bagRunChest(veteran(), fell, seededRng(seed), 9).find!.tier).toBe('bronze');
    for (const floor of [2, 3]) {
      const quit = step({ ...testRun({}), floor }, [{ t: 'abandon' }], 0, seededRng(1));
      expect(runEndOf(quit)).toEqual({ how: 'fell', floor });
      expect(bagRunChest(newcomer(), quit, noRng, 9).find).toMatchObject({ tier: 'bronze', first: true });
    }
  });
});

describe('run chest: paid at home', () => {
  const ends: Partial<DungeonRun>[] = [{ floor: 1 }, { floor: 2 }, { floor: 3, bossDefeated: true }, { status: 'dead', floor: 1 }, { status: 'dead', floor: 2 }, { status: 'dead', floor: 3 }];

  it('never empty, never money, a tier its odds allow, for every end and many seeds', () => {
    const s = veteran();
    for (const p of ends) {
      for (let seed = 1; seed <= 60; seed++) {
        const g = found(s, run(p), seededRng(seed), 9);
        expect(g.opened.loot.length).toBeGreaterThan(0);
        expect(runChestOdds(g.find.end!)[SURPRISE_TIERS.indexOf(g.opened.tier)]).toBeGreaterThan(0);
        expect(g.state.player.wallet).toEqual(s.player.wallet);
        expect(g.state.ledger.at(-1)).toMatchObject({ reason: 'pickup', note: `surprise run_chest ${g.opened.tier}` });
      }
    }
  });

  it('the first ever is bronze with fixed contents, also after the king; then it rolls', () => {
    const s = newcomer();
    const g = found(s, run({ floor: 3, bossDefeated: true, caches }), noRng, 9);
    expect(g.opened).toMatchObject({ tier: 'bronze', first: true });
    expect(g.find.extra).toBeUndefined();
    expect(g.bagged.player.wardrobe).toEqual(s.player.wardrobe);
    expect(firstSurprisePending(g.bagged.player, 'crypt')).toBe(false); // reserved while it is still closed
    expect(g.state.player.wardrobe.tallow_lantern).toBe(1);
    expect(firstSurprisePending(g.state.player, 'crypt')).toBe(false);
    expect(bagRunChest(g.bagged, run({ floor: 3, bossDefeated: true }), seededRng(1), 10).find!.tier).not.toBe('bronze');
  });

  it('a fall takes the bag, never the chest', () => {
    const dead = run({ status: 'dead', floor: 1 });
    const home = finishRun(veteran(), dead, 5)!;
    const g = found(home, dead, seededRng(3), 5);
    const floor = g.opened.loot.filter((l) => l.kind === 'floor');
    for (const l of floor) expect(g.state.player.materials[l.item as 'bone']! - (home.player.materials[l.item as 'bone'] ?? 0)).toBe(l.qty);
  });

  it('every cache of every floor open = one extra floor roll; one missed floor ends that', () => {
    const count = (c: DungeonRun['caches']): number => {
      let n = 0;
      for (let seed = 1; seed <= 200; seed++) {
        const g = found(veteran(), run({ status: 'dead', floor: 1, ...(c ? { caches: c } : {}) }), seededRng(seed), 9);
        n += g.opened.loot.filter((l) => l.kind === 'floor').reduce((a, l) => a + l.qty, 0);
      }
      return n;
    };
    expect(count(caches)).toBeGreaterThan(count({ ...caches, opened: 1 }) * 1.3);
    const chest = [{ opened: false }];
    const full = openCache(startCacheFloor(undefined, 1, chest, null), []);
    const second = startCacheFloor(full, 2, chest, null);
    expect(allCachesOpen(second)).toBe(false);
    expect(allCachesOpen(openCache(second, []))).toBe(true);
    const skipped = startCacheFloor(startCacheFloor(undefined, 1, chest, null), 2, chest, null);
    expect(allCachesOpen(openCache(skipped, []))).toBe(false);
    expect(allCachesOpen(openCache(startCacheFloor(openCache(skipped, []), 3, chest, null), []))).toBe(false);
    expect(allCachesOpen(undefined)).toBe(false);
  });
});

describe('run chest: the stairs card line', () => {
  it('says the odds now and after a fall further down, from the same table as the roll', () => {
    const r = { floor: 1, maxFloors: 3, bossDefeated: false };
    expect(runChestLine(r, false)).toBe('Run chest: Bronze 80%, Silver 18%, Gold 2%. A fall: one tier lower.');
    // 'One tier lower' is exactly the table of a fall on the next floor.
    for (const floor of [1, 2]) {
      const [b, s, g, d] = runChestOdds({ how: 'left', floor });
      expect(runChestOdds({ how: 'fell', floor: floor + 1 })).toEqual([b + s, g, d, 0]);
    }
    expect(runChestLine({ ...r, floor: 3, bossDefeated: true }, false)).toBe('Run chest: Silver 50%, Gold 42%, Diamond 8%.');
    expect(runChestLine(r, false, false)).toBe('Run chest: Bronze 80%, Silver 18%, Gold 2%.');
    expect(runChestLine(r, true)).toBe('Run chest: your first is always Bronze, also after a fall.');
  });
});
