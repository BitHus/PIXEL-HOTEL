import { describe, expect, it } from 'vitest';
import { DUNGEON_ROUNDS, ENEMIES, TWIN_OOZE_SPLIT_COUNT } from '../config.ts';
import { seededRng } from '../rng.ts';
import { blockCenter } from './grid.ts';
import { enemyTypeOf } from './step.ts';
import { step } from './step.ts';
import { enemyAt, testRun } from './testRun.ts';

const start = blockCenter(5, 5);

describe('Twin Ooze (3.2: a splitter, PLAN-CONTROLS-MOBS B3)', () => {
  it('is on the round 2 spawn list and has an easy 900 ms tell', () => {
    expect(DUNGEON_ROUNDS[2].enemies).toContain('twin_ooze');
    expect(ENEMIES.twin_ooze.windupMs).toBe(900);
    expect(ENEMIES.ooze_bit.hp).toBeLessThan(ENEMIES.twin_ooze.hp);
  });

  it('counts as a slime for drops and the Book', () => {
    expect(enemyTypeOf({ kind: 'twin_ooze', mimic: false })).toBe('slime');
    expect(enemyTypeOf({ kind: 'ooze_bit', mimic: false })).toBe('slime');
  });

  it('splits into small oozes on death, on the floor, next to where it died', () => {
    let r = testRun({ at: start, enemies: [enemyAt(1, start.x + 20, start.y, 'twin_ooze', 1)] });
    r = step(r, [{ t: 'click_enemy', id: 1 }], 0, seededRng(1));
    const bits = r.enemies.filter((e) => e.kind === 'ooze_bit');
    expect(bits).toHaveLength(TWIN_OOZE_SPLIT_COUNT);
    expect(new Set(r.enemies.map((e) => e.id)).size).toBe(r.enemies.length);
    for (const b of bits) {
      expect(Math.hypot(b.x - (start.x + 20), b.y - start.y)).toBeLessThan(40);
      expect(b.cooldownMs).toBeGreaterThan(0);
    }
  });

  it('a small ooze does not split again and gives only a little xp', () => {
    let r = testRun({ at: start, enemies: [enemyAt(1, start.x + 20, start.y, 'ooze_bit', 1)] });
    r = step(r, [{ t: 'click_enemy', id: 1 }], 0, seededRng(1));
    expect(r.enemies).toHaveLength(0);
    expect(r.xpGained).toBe(ENEMIES.ooze_bit.xp);
  });
});
