// BIG-CRYPT-1 FLOOR MOOD RULES (floorMood.ts moodRuleOf): each mood's small rule, read only in a run started with moodRules.
import { describe, expect, it } from 'vitest';
import { ENEMY_CHASE_RANGE } from '../config.ts';
import { seededRng } from '../rng.ts';
import { FLOOR_MOODS, floorMoodOf, moodRule, moodRuleLine, moodRuleOf } from './floorMood.ts';
import { blockCenter } from './grid.ts';
import type { DungeonRun } from './run.ts';
import { step } from './step.ts';
import { enemyAt, testRun } from './testRun.ts';

/** A seed whose floor `floor` has mood `id`. */
function seedFor(id: string, floor: number): number {
  for (let s = 1; s < 5000; s++) if (floorMoodOf(s, floor).id === id) return s;
  throw new Error(`no seed for ${id}`);
}

/** A test run on floor `floor` whose mood is `id`, rules on (or off). */
function moodRun(id: string, floor: number, on = true, o: Parameters<typeof testRun>[0] = {}): DungeonRun {
  const r = testRun({ ...o, floor });
  return { ...r, seed: seedFor(id, floor), ...(on ? { moodRules: true as const } : {}) };
}

describe('BIG-CRYPT-1 mood rules: data', () => {
  it('every mood has a short label, a line and gentle numbers (items only, never gold or gems)', () => {
    const labels = new Set<string>();
    for (const m of FLOOR_MOODS) {
      const r = moodRule(m);
      expect(r.label.length).toBeGreaterThan(2);
      expect(r.label.length).toBeLessThanOrEqual(12);
      expect(r.note.split(' ').length).toBeLessThanOrEqual(10);
      expect(r.playerSpeed).toBeGreaterThanOrEqual(0.85);
      expect(r.playerSpeed).toBeLessThanOrEqual(1.1);
      expect(r.enemySpeed).toBeGreaterThanOrEqual(0.8);
      expect(r.enemySpeed).toBeLessThanOrEqual(1.1);
      expect(r.chaseRange).toBeGreaterThanOrEqual(0.75);
      expect(r.chaseRange).toBeLessThanOrEqual(1.3);
      expect(r.windupPlusMs).toBeGreaterThanOrEqual(0);
      expect(r.windupPlusMs).toBeLessThanOrEqual(300);
      expect(r.dropChancePlus).toBeGreaterThanOrEqual(0);
      expect(r.dropChancePlus).toBeLessThanOrEqual(0.1);
      expect(Object.keys(m.rule).every((k) => !/gold|gem/i.test(k))).toBe(true);
      labels.add(r.label);
    }
    expect(labels.size).toBe(FLOOR_MOODS.length);
    expect(moodRuleLine(FLOOR_MOODS.find((m) => m.id === 'drowned_ossuary')!)).toBe('Damp: You wade slower, but more finds wash up.');
  });

  it('no rule without moodRules or outside the crypt (old runs, the mine, tests: as before)', () => {
    expect(moodRuleOf({ place: 'crypt', seed: 3, floor: 1 })).toBeNull();
    expect(moodRuleOf({ moodRules: true, place: 'mine', seed: 3, floor: 1 })).toBeNull();
    expect(moodRuleOf({ moodRules: true, place: 'crypt', seed: 3, floor: 1 })?.id).toBe(floorMoodOf(3, 1).id);
  });
});

describe('BIG-CRYPT-1 mood rules: in the run', () => {
  it('Chilled: an enemy walks slower', () => {
    const run = (on: boolean): number => {
      const r0 = moodRun('frost_vault', 3, on, { at: blockCenter(2, 2), enemies: [enemyAt(1, blockCenter(8, 2).x, blockCenter(8, 2).y, 'skeleton', 99)] });
      const r = step(r0, [], 1000, seededRng(1));
      return r0.enemies[0]!.x - r.enemies[0]!.x;
    };
    expect(run(true)).toBeCloseTo(run(false) * 0.85, 0);
    expect(run(true)).toBeLessThan(run(false));
  });

  it('Damp: the player wades slower', () => {
    const run = (on: boolean): number => {
      const r0 = moodRun('drowned_ossuary', 2, on, { at: blockCenter(2, 2) });
      const r = step(r0, [{ t: 'click_point', ...blockCenter(9, 2) }], 1000, seededRng(1));
      return r.player.x - r0.player.x;
    };
    expect(run(true)).toBeLessThan(run(false));
    expect(run(true)).toBeCloseTo(run(false) * 0.9, 0);
  });

  it('Candle-lit: an enemy notices you later; Echoing: from further', () => {
    const dist = ENEMY_CHASE_RANGE * 0.9;
    const moved = (id: string, floor: number, on: boolean, d: number): boolean => {
      const at = blockCenter(2, 2);
      const r0 = moodRun(id, floor, on, { at, enemies: [enemyAt(1, at.x + d, at.y, 'skeleton', 99)] });
      const r = step(r0, [], 300, seededRng(1));
      return r.enemies[0]!.x !== r0.enemies[0]!.x;
    };
    expect(moved('old_crypt', 1, false, dist)).toBe(true);
    expect(moved('old_crypt', 1, true, dist)).toBe(false);
    expect(moved('bone_hall', 3, false, ENEMY_CHASE_RANGE * 1.1)).toBe(false);
    expect(moved('bone_hall', 3, true, ENEMY_CHASE_RANGE * 1.1)).toBe(true);
  });

  it('Echoing: a melee wind-up rings longer', () => {
    const windup = (on: boolean): number => {
      const at = blockCenter(3, 3);
      const r0 = moodRun('bone_hall', 3, on, { at, enemies: [{ ...enemyAt(1, at.x + 30, at.y, 'skeleton', 99), cooldownMs: 0 }] });
      const r = step(r0, [], 100, seededRng(1));
      const e = r.events.find((x) => x.t === 'windup');
      return e && e.t === 'windup' ? e.ms : -1;
    };
    expect(windup(false)).toBeGreaterThan(0);
    expect(windup(true)).toBe(windup(false) + 150);
  });

  it('Glowing: every chest holds a glowcap spore', () => {
    const at = blockCenter(3, 3);
    const chest = { id: 1, kind: 'wooden' as const, mimic: false, opened: false, x: at.x, y: at.y };
    const opened = (on: boolean): number => {
      const r = step(moodRun('glowcap_hollow', 1, on, { at, chests: [chest] }), [], 100, seededRng(1));
      return r.events.flatMap((e) => (e.t === 'chest_found' ? e.loot : [])).filter((l) => l.item === 'glowcap_spore').reduce((a, l) => a + l.qty, 0);
    };
    expect(opened(true)).toBe(opened(false) + 1);
  });
});
