import { describe, expect, it } from 'vitest';
import type { DungeonRun } from '@pixel-hotel/shared';
import { depthTitle, floorLines, showHp } from './mineHudLines.ts';
import { enemyInReach } from './mineReach.ts';

type R = DungeonRun;
const run = (o: object): R => ({ floor: 4, maxFloors: 10, dig: { cave: true, kinds: [] }, ...o }) as unknown as R;
const near = (dx: number, hp = 5, me = 30): R => ({ player: { x: 0, y: 0, hp: me, maxHp: 30 }, enemies: [{ x: dx, y: 0, hp }] }) as unknown as R;

describe('MINE M2: one line and a pickaxe', () => {
  it('the title is short enough for one phone line, for every depth', () => {
    expect(depthTitle(4)).toBe('Depth 4 \u00b7 Slate Narrows');
    for (let d = 1; d <= 11; d++) expect(depthTitle(d).length, depthTitle(d)).toBeLessThanOrEqual(26);
  });
  it('the floor lines are plain words, not n/m counters', () => {
    const lines = floorLines(run({ seam: { kind: 'iron', depth: 6 } }), 8);
    expect(lines).toContain('Rich iron today: at depth 6');
    expect(lines).toContain('Your deepest: 8');
    expect(lines.join(' ')).not.toMatch(/\d\/\d/);
    expect(floorLines(run({ dig: undefined, floor: 9 }), 1)).toEqual([]);
  });
  it('the hp bar shows when hurt or an enemy is near, the sword only with a living enemy in reach', () => {
    expect(showHp(near(400))).toBe(false);
    expect(showHp(near(400, 5, 12))).toBe(true);
    expect(showHp(near(100))).toBe(true);
    expect(enemyInReach(near(100))).toBe(false);
    expect(enemyInReach(near(40))).toBe(true);
    expect(enemyInReach(near(40, 0))).toBe(false);
  });
});
