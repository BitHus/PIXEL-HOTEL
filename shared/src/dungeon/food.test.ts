import { describe, expect, it } from 'vitest';
import { createNewPlayer } from '../newPlayer.ts';
import { applyChange } from '../ledger.ts';
import { seededRng } from '../rng.ts';
import { ledgerGold, ledgerMaterials } from '../testState.ts';
import type { MaterialId } from '../types.ts';
import { finishRun, packLunch, startRun } from './bank.ts';
import { step } from './step.ts';
import { chestHasSpore, sporeRoll } from './spore.ts';
import { GLOWCAP_SPORE_CHANCE } from '../config.ts';
import { enemyAt, testRun } from './testRun.ts';
import type { DungeonRun } from './run.ts';

const withGoods = (m: Partial<Record<MaterialId, number>>) => applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: m }, 0)!;
const eat = (r: DungeonRun): DungeonRun => step(r, [{ t: 'eat' }], 0, seededRng(1));

describe('the lunch box (section 10b)', () => {
  it('holds at most 3 food items, only food the player has', () => {
    const s = withGoods({ potato_stew: 2, roasted_turnip: 5, turnip: 4 });
    expect(packLunch(s, ['potato_stew', 'potato_stew', 'potato_stew', 'roasted_turnip'])).toEqual(['potato_stew', 'potato_stew', 'roasted_turnip']);
    expect(packLunch(s, ['turnip', 'roasted_turnip', 'roasted_turnip', 'roasted_turnip', 'roasted_turnip'])).toEqual([
      'roasted_turnip',
      'roasted_turnip',
      'roasted_turnip',
    ]);
    const { state, run } = startRun(s, 5, 1, 1, ['potato_stew', 'roasted_turnip', 'roasted_turnip', 'roasted_turnip']);
    expect(run.player.food).toEqual(['potato_stew', 'roasted_turnip', 'roasted_turnip']);
    expect(state.player.materials).toMatchObject({ potato_stew: 1, roasted_turnip: 3 });
    expect(ledgerMaterials(state)).toEqual(state.player.materials);
  });

  it('healing food heals and shares the potion cooldown', () => {
    let r = testRun({ potions: 1 });
    r = { ...r, player: { ...r.player, hp: 10, food: ['potato_stew', 'roasted_turnip'] } };
    r = eat(r);
    expect(r.player).toMatchObject({ hp: 25, food: ['roasted_turnip'] });
    expect(r.events).toEqual([{ t: 'eat', food: 'potato_stew', healed: 15, buff: null }]);
    // The cooldown (1 s) is shared with potions.
    expect(eat(r).player.hp).toBe(25);
    expect(step(r, [{ t: 'drink_potion' }], 0, seededRng(1)).player.potions).toBe(1);
    r = step(r, [], 1000, seededRng(1));
    expect(eat(r).player).toMatchObject({ hp: 30, food: [] });
  });

  it('does not eat healing food at full hp', () => {
    let r = testRun();
    r = { ...r, player: { ...r.player, food: ['roasted_turnip'] } };
    expect(eat(r).player.food).toEqual(['roasted_turnip']);
  });

  it('each buff applies once per run', () => {
    let r = testRun();
    r = { ...r, player: { ...r.player, food: ['carrot_soup', 'carrot_soup', 'pumpkin_pie', 'pumpkin_pie', 'glowcap_broth'] } };
    const before = r.player;
    r = eat(r);
    expect(r.player).toMatchObject({ attackMin: before.attackMin + 1, attackMax: before.attackMax + 1, buffs: ['attack'] });
    // The second soup does nothing now: the pie is next.
    r = eat(r);
    expect(r.player).toMatchObject({ maxHp: before.maxHp + 10, hp: before.hp + 10, attackMin: before.attackMin + 1 });
    r = eat(r);
    expect(r.player.attackCooldownMs).toBe(300);
    expect(r.player.food).toEqual(['carrot_soup', 'pumpkin_pie']);
    expect(eat(r).player).toEqual(r.player);
    expect(r.player.buffs).toEqual(['attack', 'max_hp', 'attack_cooldown']);
  });

  it('glowcap broth makes hits come every 300 ms', () => {
    let r = testRun({ enemies: [enemyAt(1, 100, 100, 'slime', 99)], at: { x: 80, y: 100 } });
    r = { ...r, player: { ...r.player, food: ['glowcap_broth'] } };
    r = eat(r);
    r = step(r, [{ t: 'click_enemy', id: 1 }], 0, seededRng(1));
    expect(r.player.attackReadyAt).toBe(r.timeMs + 300);
  });

  it('the max hp from a pie stays after a level up', () => {
    let r = testRun({ xp: 14, enemies: [enemyAt(1, 100, 100, 'slime', 1)], at: { x: 80, y: 100 } });
    r = { ...r, player: { ...r.player, food: ['pumpkin_pie'] } };
    r = eat(r);
    r = step(r, [{ t: 'click_enemy', id: 1 }], 0, seededRng(1));
    expect(r.player).toMatchObject({ level: 2, maxHp: 33 + 10, hp: 43 });
  });

  it('food in the lunch box is lost on death; uneaten food comes home after leaving', () => {
    const s = withGoods({ potato_stew: 2 });
    const started = startRun(s, 5, 1, 1, ['potato_stew', 'potato_stew']);
    let dead: DungeonRun = { ...started.run, player: { ...started.run.player, hp: 1 }, enemies: [enemyAt(1, started.run.player.x, started.run.player.y + 20, 'skeleton', 99)] };
    dead = step(dead, [], 3000, seededRng(1));
    expect(dead.status).toBe('dead');
    expect(dead.player.food).toEqual([]);
    expect(dead.lost.slots).toContainEqual({ kind: 'material', id: 'potato_stew', qty: 2 });
    const afterDeath = finishRun(started.state, dead, 2)!;
    expect(afterDeath.player.materials.potato_stew).toBeUndefined();

    const left: DungeonRun = { ...started.run, status: 'left', player: { ...started.run.player, food: ['potato_stew'] } };
    const home = finishRun(started.state, left, 2)!;
    expect(home.player.materials.potato_stew).toBe(1);
    for (const x of [afterDeath, home]) {
      expect(ledgerMaterials(x)).toEqual(x.player.materials);
      expect(ledgerGold(x)).toBe(x.player.wallet.gold);
    }
  });
});

describe('the glowcap spore (own stream: hash of run seed and chest id)', () => {
  const openChest = (seed: number, chestId: number, rng = seededRng(1)) => {
    const chest = { id: chestId, kind: 'wooden' as const, mimic: false, opened: false, x: 80, y: 80 };
    const run = { ...testRun({ at: { x: 80, y: 80 }, chests: [chest] }), seed };
    const r = step(run, [], 100, rng);
    expect(r.chests[0]?.opened).toBe(true);
    return r.events.flatMap((e) => (e.t === 'chest_found' ? e.loot : [])).some((l) => l.item === 'glowcap_spore');
  };

  it('golden count: 103 of 2000 run seeds give a spore from chest 1 (about 5%, pinned, never reshuffled by other rng use)', () => {
    let spores = 0;
    for (let seed = 1; seed <= 2000; seed++) if (chestHasSpore(seed, 1)) spores++;
    expect(spores).toBe(103);
  });

  it('threshold: the roll must be strictly under the chance', () => {
    const roll = sporeRoll(7, 1);
    expect(chestHasSpore(7, 1, roll + 1e-9)).toBe(true);
    expect(chestHasSpore(7, 1, roll)).toBe(false);
    expect(chestHasSpore(7, 1, 0)).toBe(false);
    expect(chestHasSpore(7, 1, 1)).toBe(true);
  });

  it('the roll does not depend on the shared rng: any rng stream gives the same spore', () => {
    const stubs = [() => 0, () => 0.999, seededRng(99)];
    for (let seed = 1; seed <= 60; seed++) {
      const want = chestHasSpore(seed, 1);
      for (const rng of stubs) expect(openChest(seed, 1, rng)).toBe(want);
    }
  });

  it('about 5% over 500 draws of the pure roll (loose band, fixed inputs)', () => {
    let n = 0;
    for (let id = 1; id <= 500; id++) if (sporeRoll(7, id) < GLOWCAP_SPORE_CHANCE) n++;
    expect(n).toBeGreaterThan(10);
    expect(n).toBeLessThan(45);
  });
});
