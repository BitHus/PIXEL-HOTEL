// Gems in the dungeon and the mine (step BG4): sources, pickups, the death rule, banking through the ledger.

import { describe, expect, it } from 'vitest';
import { DEATH_GOLD_LOSS, DROP_MAGNET_PX, GEMS, GEM_DROP_MULT, GEM_PICKUP_REACH, GEM_RANK_MULT, MINE_LANTERN_MS, ROCK_HITS } from '../config.ts';
import { gainsFromRunEvents } from '../gains.ts';
import { gemStacks } from '../gemStacks.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { seededRng } from '../rng.ts';
import type { Rng } from '../types.ts';
import { finishRun } from './bank.ts';
import { blockCenter } from './grid.ts';
import type { DungeonRun } from './run.ts';
import { step } from './step.ts';
import { enemyAt, testRun } from './testRun.ts';

const start = blockCenter(5, 5);
/** An rng that always rolls 0: every chance hits, every amount is the minimum. */
const low: Rng = () => 0;
const gemEvents = (r: DungeonRun) => r.events.filter((e) => e.t === 'gem_drop' || e.t === 'gem_pickup');

describe('gem sources in the run', () => {
  it('a kill drops a pile at the enemy (the enemy rank scales it)', () => {
    const r = step(testRun({ at: start, enemies: [enemyAt(1, start.x + 100, start.y, 'skeleton', 1)] }), [{ t: 'click_enemy', id: 1 }], 0, low);
    // The skeleton is out of reach: walk there, then the hit lands and it dies.
    let s = r;
    for (let i = 0; i < 40 && s.enemies.length > 0; i++) s = step(s, [], 100, low);
    expect(s.enemies).toEqual([]);
    expect(s.pickups.length + s.bag.gems).toBeGreaterThan(0);
  });

  it('a wooden chest holds common gems, a golden chest rare ones (x2)', () => {
    const wooden = step(testRun({ at: start, chests: [{ id: 1, kind: 'wooden', mimic: false, opened: false, x: start.x, y: start.y }] }), [], 200, low);
    const golden = step(testRun({ at: start, chests: [{ id: 1, kind: 'golden', mimic: false, opened: false, x: start.x, y: start.y }] }), [], 200, low);
    const gems = (r: DungeonRun): number => r.events.flatMap((e) => (e.t === 'chest_found' ? e.loot : [])).filter((l) => l.item === 'gems').reduce((a, l) => a + l.qty, 0);
    expect(gems(wooden)).toBe(GEMS.chest.min * GEM_DROP_MULT * GEM_RANK_MULT.common);
    expect(gems(golden)).toBe(GEMS.chest.min * GEM_DROP_MULT * GEM_RANK_MULT.rare);
  });

  it('a mine rock drops gems by its kind', () => {
    const rock = { id: 1, kind: 'mithril' as const, hitsLeft: 1, x: start.x + 20, y: start.y };
    let r: DungeonRun = { ...testRun({ at: start }), place: 'mine', rocks: [rock], lanternEndsAt: MINE_LANTERN_MS };
    r = { ...r, player: { ...r.player, minesMithril: true } };
    r = step(r, [{ t: 'click_rock', id: 1 }], 100, low);
    expect(ROCK_HITS.mithril).toBeGreaterThan(1);
    expect(r.bag.gems).toBe(GEMS.rock.min * GEM_DROP_MULT * GEM_RANK_MULT.ultra_rare);
  });

  it('the Bone King always drops gems (boss source)', () => {
    let r = testRun({ at: start, floor: 3, enemies: [enemyAt(1, start.x + 20, start.y, 'bone_king', 1)] });
    r = step(r, [{ t: 'click_enemy', id: 1 }], 100, seededRng(3));
    expect(r.bossDefeated).toBe(true);
    // Dropped at the boss's feet, picked up at once, then banked with the boss.
    expect(r.banked.gems).toBeGreaterThanOrEqual(GEMS.boss.min * GEM_RANK_MULT.ultra_rare);
  });

  it('no gems when the roll misses', () => {
    const miss: Rng = () => 0.9999;
    const r = step(testRun({ at: start, chests: [{ id: 1, kind: 'wooden', mimic: false, opened: false, x: start.x, y: start.y }] }), [], 100, miss);
    expect(gemEvents(r)).toEqual([]);
  });
});

describe('gem pickups', () => {
  const withPile = (at = { x: start.x + DROP_MAGNET_PX + 40, y: start.y }): DungeonRun => ({ ...testRun({ at: start }), pickups: [{ id: 1, x: at.x, y: at.y, qty: 3 }] });

  it('a pile far away stays on the floor', () => {
    const r = step(withPile(), [], 100, low);
    expect(r.pickups).toHaveLength(1);
    expect(r.bag.gems).toBe(0);
  });

  it('walking onto it puts the gems in the bag (a click on the pile is a walk)', () => {
    let r = withPile();
    r = step(r, [{ t: 'click_point', x: start.x + DROP_MAGNET_PX + 40, y: start.y }], 0, low);
    for (let i = 0; i < 20 && r.pickups.length > 0; i++) r = step(r, [], 100, low);
    expect(r.pickups).toEqual([]);
    expect(r.bag.gems).toBe(3);
  });

  it('is collected from GEM_PICKUP_REACH away', () => {
    const r = step(withPile({ x: start.x + GEM_PICKUP_REACH - 1, y: start.y }), [], 100, low);
    expect(r.bag.gems).toBe(3);
    expect(gainsFromRunEvents(r.events)).toEqual([{ itemId: 'gems', count: 3, rank: 'common' }]);
  });

  it('owner 2 Dec: a pile inside the magnet radius flies to the player (no need to stand in it), one beyond it stays', () => {
    const near = withPile({ x: start.x + DROP_MAGNET_PX - 4, y: start.y });
    let r = near;
    for (let i = 0; i < 10 && r.pickups.length > 0; i++) r = step(r, [], 100, low);
    expect(r.pickups).toEqual([]);
    expect(r.bag.gems).toBe(3);
    let far = withPile({ x: start.x + DROP_MAGNET_PX + 40, y: start.y });
    for (let i = 0; i < 10; i++) far = step(far, [], 100, low);
    expect(far.pickups).toHaveLength(1);
    expect(far.bag.gems).toBe(0);
  });

  it('a fresh pile waits DROP_PICKUP_DELAY_MS before it flies (the pop is seen)', () => {
    const r0: DungeonRun = { ...testRun({ at: start }), pickups: [{ id: 1, x: start.x + 80, y: start.y, qty: 3, bornMs: 0 }] };
    const r = step(r0, [], 100, low);
    expect(r.pickups[0]!.x).toBe(start.x + 80);
    expect(r.pickups[0]!.fly).toBeUndefined();
  });

  it('GEM STACKS: a mimic drop lies as denomination gems that add up to the roll, and all of it reaches the bag', () => {
    const golden = step(testRun({ at: start, enemies: [{ ...enemyAt(1, start.x + 4, start.y, 'skeleton', 1), mimic: true }] }), [{ t: 'click_enemy', id: 1 }], 200, low);
    const qty = GEMS.mimic.min * GEM_DROP_MULT * GEM_RANK_MULT.rare;
    // One drop event for the whole amount, one pickup per denomination piece, the same total in the bag.
    expect(golden.events.filter((e) => e.t === 'gem_drop')).toHaveLength(1);
    const picks = golden.events.filter((e) => e.t === 'gem_pickup');
    expect(picks.map((e) => (e as { qty: number }).qty)).toEqual(gemStacks(qty).map((p) => p.value));
    expect(golden.bag.gems).toBe(qty);
    // A big hand-made amount: every piece flies in and the bag gets exactly the total.
    const total = 137;
    const pieces = gemStacks(total);
    expect(pieces.map((p) => p.value)).toEqual([100, 10, 10, 10, 5, 1, 1]);
    let s: DungeonRun = { ...testRun({ at: start }), pickups: pieces.map((p, i) => ({ id: i + 1, x: start.x + 40 + i * 6, y: start.y, qty: p.value, bornMs: 0 })) };
    for (let i = 0; i < 20 && s.pickups.length > 0; i++) s = step(s, [], 100, low);
    expect(s.bag.gems).toBe(total);
  });

  it('the stairs sweep a distant pile exactly once', () => {
    let r: DungeonRun = { ...withPile(), status: 'exit_choice' };
    r = step(r, [{ t: 'choose_exit', choice: 'deeper' }], 0, low);
    expect(r.xpGained).toBe(5); // SK-2: an exit reached
    expect(r.pickups).toEqual([]);
    expect(r.bag.gems).toBe(3);
    expect(step({ ...r, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'leave' }], 0, low).banked.gems).toBe(3);
  });
});

describe('gems when the run ends', () => {
  const bagged = (gems: number, gold = 0): DungeonRun => {
    const r = testRun({ at: start });
    return { ...r, bag: { slots: [], gold, gems } };
  };

  it('Leave keeps every gem (banked)', () => {
    let r: DungeonRun = { ...bagged(7), status: 'exit_choice' };
    r = step(r, [{ t: 'choose_exit', choice: 'leave' }], 0, low);
    expect(r.status).toBe('left');
    expect(r.banked.gems).toBe(7);
    expect(r.bag.gems).toBe(0);
  });

  it('death loses the same share as gold (rounded: the player keeps the rounded down part)', () => {
    let r = bagged(9, 41);
    r = { ...r, enemies: [enemyAt(1, start.x + 30, start.y, 'skeleton', 99)], player: { ...r.player, hp: 1 } };
    for (let i = 0; i < 12 && r.status === 'active'; i++) r = step(r, [], 100, seededRng(1));
    expect(r.status).toBe('dead');
    const kept = Math.floor(9 * (1 - DEATH_GOLD_LOSS));
    expect(r.banked.gems).toBe(kept);
    expect(r.lost.gems).toBe(9 - kept);
    expect(r.banked.gems + r.lost.gems).toBe(9);
    expect(r.bag.gems).toBe(0);
  });

  it('the mine carries the player out with all gems (ore is halved, gems are not)', () => {
    let r: DungeonRun = { ...bagged(5), place: 'mine', lanternEndsAt: MINE_LANTERN_MS, enemies: [enemyAt(1, start.x + 30, start.y, 'skeleton', 99)] };
    r = { ...r, player: { ...r.player, hp: 1 } };
    for (let i = 0; i < 12 && r.status === 'active'; i++) r = step(r, [], 100, seededRng(1));
    expect(r.status).toBe('dead');
    expect(r.banked.gems).toBe(5);
    expect(r.lost.gems).toBe(0);
  });

  it('banking: the ledger adds the banked gems to the wallet, once, and the entry says so', () => {
    const state = createNewPlayer(undefined, 0);
    let r: DungeonRun = { ...bagged(6, 10), status: 'exit_choice' };
    r = step(r, [{ t: 'choose_exit', choice: 'leave' }], 0, low);
    const next = finishRun({ ...state, run: null }, r, 5)!;
    // ECON-1: the run money banks as gems too; the rare gold is untouched.
    expect(next.player.wallet.gems).toBe(state.player.wallet.gems + 6 + 10);
    expect(next.player.wallet.gold).toBe(state.player.wallet.gold);
    const entry = next.ledger.at(-1)!;
    expect(entry).toMatchObject({ reason: 'dungeon_bank', gemsDelta: 16, goldDelta: 0 });
    // The ledger adds up: the wallet is the sum of the deltas.
    expect(next.ledger.reduce((a, e) => a + (e.gemsDelta ?? 0), 0)).toBe(next.player.wallet.gems);
  });
});
