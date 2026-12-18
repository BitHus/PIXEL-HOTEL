// BIG-CRYPT-1 THE RUNE GATE FLOOR + ITS CHOICE (gateChoice.ts): one seeded gate floor a run, its open gate asks Ward or Mend near the
// stairs, and a Ward keeps the best finds on death on top of the caches. Never gold or gems.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CRYPT_LIFE_ENABLED, FLOOR_MOOD_RULES_ENABLED, RUNE_GATE_ENABLED, RUNE_GATE_ONE_FLOOR, RUNE_GATE_PICK_BLOCKS, RUNE_MEND_HEAL, RUNE_WARD_ITEMS } from '../config.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { seededRng } from '../rng.ts';
import { startRun } from './bank.ts';
import { gateChoiceOpen, lootValue, runeFloorOf, wardPicks } from './gateChoice.ts';
import { blockCenter } from './grid.ts';
import type { Loot } from './loot.ts';
import { newRun, type DungeonRun } from './run.ts';
import { bagLoot } from './runBag.ts';
import { runesSealed } from './runeGate.ts';
import { step } from './step.ts';
import { enemyAt, testRun } from './testRun.ts';

const total = (ls: readonly Loot[], item: string): number => ls.filter((l) => l.item === item).reduce((a, l) => a + l.qty, 0);
const oneGate = (seed: number): DungeonRun => newRun({ seed, round: 2, xp: 0, gear: [], potions: 0, life: true, runes: true, runeOneFloor: true });
const allTaken = (r: DungeonRun): DungeonRun => (r.runes ? { ...r, runes: { ...r.runes, items: [], got: r.runes.need } } : r);
const deeper = (r: DungeonRun): DungeonRun => step({ ...r, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(1));

/** A test run on an open map with an open gate (3 of 3 keys) on floor 1, the player at (c, r). */
function openGate(c: number, row: number, extra: Partial<DungeonRun> = {}): DungeonRun {
  const r = testRun({ at: blockCenter(c, row) });
  return { ...r, runes: { floor: 1, items: [], need: 3, got: 3 }, runeFloor: 1, ...extra };
}

describe('BIG-CRYPT-1 rune gate floor', () => {
  it('the gate floor is 1 .. maxFloors - 1, seeded, and both early floors happen', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 - 1 }), fc.integer({ min: 2, max: 6 }), (seed, max) => {
        const f = runeFloorOf(seed, max);
        expect(f).toBeGreaterThanOrEqual(1);
        expect(f).toBeLessThan(max);
        expect(runeFloorOf(seed, max)).toBe(f);
      }),
    );
    expect(runeFloorOf(5, 1)).toBe(0);
    const seen = new Set(Array.from({ length: 40 }, (_, i) => runeFloorOf(i * 7919, 3)));
    expect([...seen].sort()).toEqual([1, 2]);
  });

  it('only the gate floor holds keys; every other floor is open', () => {
    let gates = 0;
    for (let seed = 1; seed <= 12; seed++) {
      let r = oneGate(seed);
      expect(r.runeFloor).toBe(runeFloorOf(seed, r.maxFloors));
      for (;;) {
        if (r.floor === r.runeFloor) {
          if ((r.runes?.need ?? 0) > 0) gates++;
        } else {
          expect(r.runes?.need).toBe(0);
          expect(runesSealed(r)).toBe(false);
        }
        if (r.floor >= r.maxFloors) break;
        r = deeper(allTaken(r));
      }
    }
    expect(gates).toBeGreaterThanOrEqual(10); // nearly every gate floor has room for its keys
  });

  it('a real crypt run (startRun) gets the gate floor and the mood rules exactly when the switches are on', () => {
    const { run } = startRun(createNewPlayer(undefined, 0), 7, 1000, 2);
    expect(run.runeFloor !== undefined).toBe(CRYPT_LIFE_ENABLED && RUNE_GATE_ENABLED && RUNE_GATE_ONE_FLOOR);
    expect(run.moodRules === true).toBe(CRYPT_LIFE_ENABLED && FLOOR_MOOD_RULES_ENABLED);
  });
});

describe('BIG-CRYPT-1 the gate asks a choice', () => {
  it('opens only near the stairs, with every key taken, once', () => {
    const map = testRun().map;
    const { c, r: row } = map.exit;
    expect(gateChoiceOpen(openGate(c, row))).toBe(true);
    expect(gateChoiceOpen(openGate(c - RUNE_GATE_PICK_BLOCKS, row))).toBe(c - RUNE_GATE_PICK_BLOCKS >= 0);
    const far = Math.max(0, c - RUNE_GATE_PICK_BLOCKS - 1);
    if (Math.abs(far - c) > RUNE_GATE_PICK_BLOCKS) expect(gateChoiceOpen(openGate(far, row))).toBe(false);
    expect(gateChoiceOpen(openGate(c, row, { runes: { floor: 1, items: [], need: 3, got: 2 } }))).toBe(false);
    expect(gateChoiceOpen(openGate(c, row, { runes: { floor: 1, items: [], need: 0, got: 0 } }))).toBe(false);
    expect(gateChoiceOpen(openGate(c, row, { gate: { floor: 1, pick: 'mend' } }))).toBe(false);
  });

  it('Mend heals its share (capped at max hp); a second pick does nothing', () => {
    const { c, r: row } = testRun().map.exit;
    const r0 = openGate(c, row);
    const hurt = { ...r0, player: { ...r0.player, hp: 2 } };
    const a = step(hurt, [{ t: 'gate', pick: 'mend' }], 0, seededRng(1));
    const heal = Math.round(r0.player.maxHp * RUNE_MEND_HEAL);
    expect(a.player.hp).toBe(Math.min(r0.player.maxHp, 2 + heal));
    expect(a.gate).toEqual({ floor: 1, pick: 'mend' });
    expect(a.events).toContainEqual({ t: 'gate_pick', pick: 'mend', healed: a.player.hp - 2 });
    const b = step(a, [{ t: 'gate', pick: 'ward' }], 0, seededRng(1));
    expect(b.gate?.pick).toBe('mend');
    // Away from the stairs nothing happens.
    const away = step({ ...hurt, player: { ...hurt.player, ...blockCenter(0, 0) } }, [{ t: 'gate', pick: 'mend' }], 0, seededRng(1));
    expect(away.gate).toBeUndefined();
    expect(away.player.hp).toBe(2);
  });

  it('Ward: on death the best finds (one of each, by base value) are kept, the rest lost; gold still halves', () => {
    const { c, r: row } = testRun().map.exit;
    let r = step(openGate(c - 2, row - 2), [{ t: 'gate', pick: 'ward' }], 0, seededRng(1)); // near the stairs, not on them
    expect(r.gate?.pick).toBe('ward');
    const at = r.player;
    r = {
      ...r,
      enemies: [enemyAt(9, at.x + 30, at.y, 'skeleton', 99)],
      player: { ...r.player, hp: 1 },
      bag: {
        slots: [
          { kind: 'material', id: 'bone', qty: 5 },
          { kind: 'material', id: 'crystal', qty: 2 },
          { kind: 'material', id: 'bat_wing', qty: 3 },
          { kind: 'material', id: 'royal_bone', qty: 1 },
        ],
        gold: 40,
        gems: 0,
      },
    };
    r = step(r, [], 1000, seededRng(1));
    expect(r.status).toBe('dead');
    const banked = bagLoot(r.banked);
    expect(RUNE_WARD_ITEMS).toBe(3);
    expect(total(banked, 'crystal')).toBe(1);
    expect(total(banked, 'royal_bone')).toBe(1);
    expect(total(banked, 'bat_wing')).toBe(1);
    expect(total(banked, 'bone')).toBe(0);
    expect(total(bagLoot(r.lost), 'crystal')).toBe(1);
    expect(total(bagLoot(r.lost), 'bone')).toBe(5);
    expect(r.banked.gold).toBe(20);
    expect(r.events).toContainEqual({ t: 'ward_kept', items: 3 });
  });

  it('without the ward a death loses the same as before', () => {
    const r0 = testRun();
    let r: DungeonRun = {
      ...r0,
      enemies: [enemyAt(9, r0.player.x + 30, r0.player.y, 'skeleton', 99)],
      player: { ...r0.player, hp: 1 },
      bag: { slots: [{ kind: 'material', id: 'crystal', qty: 2 }], gold: 0, gems: 0 },
    };
    r = step(r, [], 1000, seededRng(1));
    expect(r.status).toBe('dead');
    expect(bagLoot(r.banked)).toEqual([]);
    expect(total(bagLoot(r.lost), 'crystal')).toBe(2);
    expect(r.events.some((e) => e.t === 'ward_kept')).toBe(false);
  });

  it('property: ward picks are at most N distinct finds from the pool, never gold or gems, the best first', () => {
    const ITEMS = ['bone', 'crystal', 'cloth', 'gold', 'gems', 'bone_dust', 'bat_wing', 'royal_bone'];
    fc.assert(
      fc.property(fc.array(fc.record({ item: fc.constantFrom(...ITEMS), qty: fc.integer({ min: 0, max: 9 }) }), { maxLength: 10 }), fc.integer({ min: 0, max: 5 }), (pool, n) => {
        const picks = wardPicks(pool, n);
        expect(picks.length).toBeLessThanOrEqual(n);
        expect(new Set(picks.map((p) => p.item)).size).toBe(picks.length);
        for (const p of picks) {
          expect(p.qty).toBe(1);
          expect(['gold', 'gems']).not.toContain(p.item);
          expect(total(pool, p.item)).toBeGreaterThan(0);
        }
        for (let i = 1; i < picks.length; i++) expect(lootValue(picks[i - 1]!.item)).toBeGreaterThanOrEqual(lootValue(picks[i]!.item));
      }),
    );
  });
});
