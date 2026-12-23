import { describe, expect, it } from 'vitest';
import { seededRng } from '../rng.ts';
import { blockAt, blockCenter, isFloorBlock } from './grid.ts';
import { newCaveRun, type DungeonRun } from './run.ts';
import { step } from './step.ts';
import { enemyAt, openMap, testRun } from './testRun.ts';

const far = blockCenter(9, 9);
const press = (r: DungeonRun): DungeonRun => step(r, [{ t: 'unstuck' }], 0, seededRng(1));
const types = (r: DungeonRun): string[] => r.events.map((e) => e.t);
/** The foe shut in its own corner: walls round block (6, 9), three blocks from the player. */
function walledMap() {
  const map = openMap();
  const blocks = map.blocks.slice();
  for (let r = 8; r <= 10; r++) for (let c = 5; c <= 7; c++) if (c !== 6 || r !== 9) blocks[r * map.cols + c] = 'wall';
  return { ...map, blocks };
}

describe('I am stuck in a run', () => {
  it('moves only the player: hp, bag, time, foes, chests and drops stay', () => {
    const base = testRun({ at: far, enemies: [enemyAt(1, 80, 80, 'slime', 7)], potions: 2 });
    const r0: DungeonRun = { ...base, timeMs: 5000, player: { ...base.player, hp: 3, path: [{ x: 1, y: 1 }], attackHold: true }, bag: { ...base.bag, gems: 4, gold: 9 } };
    const r = press(r0);
    expect(types(r)).toEqual(['unstuck']);
    expect({ x: r.player.x, y: r.player.y }).toEqual(r0.map.spawn);
    expect(r.player).toMatchObject({ hp: 3, potions: 2, path: [], attackHold: false });
    for (const k of ['bag', 'enemies', 'chests', 'timeMs', 'floor', 'status', 'pickups', 'lost', 'banked', 'map'] as const) expect(r[k]).toEqual(r0[k]);
  });

  it('is refused while a foe that can reach you has noticed you, or winds up', () => {
    const near = press(testRun({ at: far, enemies: [enemyAt(1, far.x - 96, far.y)] }));
    expect(types(near)).toEqual(['unstuck_no']);
    expect({ x: near.player.x, y: near.player.y }).toEqual(far);
    const blow = press(testRun({ at: far, enemies: [{ ...enemyAt(1, 80, 80), windupMs: 200 }] }));
    expect(types(blow)).toEqual(['unstuck_no']);
  });

  it('a near foe that cannot reach you does not hold you: a real trap always opens', () => {
    const foe = blockCenter(6, 9);
    expect(types(press(testRun({ at: far, map: walledMap(), enemies: [enemyAt(1, foe.x, foe.y)] })))).toEqual(['unstuck']);
  });

  it('the mine: back on open floor, the climb out breaks, a cracking tile refuses', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const run = { ...newCaveRun({ seed, xp: 0, gear: [], potions: 0 }), enemies: [] };
      const at = blockAt(run.map.spawn);
      expect(isFloorBlock(run.map, at.c, at.r)).toBe(true);
      const r = press({ ...run, player: { ...run.player, x: run.player.x + 40, ropeUpAt: 3000 } });
      expect(types(r)).toEqual(['rope_broken', 'unstuck']);
      expect(r.player).toMatchObject({ ...run.map.spawn, ropeUpAt: null });
      expect(r.dig!.kinds).toEqual(run.dig!.kinds);
    }
    const run = { ...newCaveRun({ seed: 1, xp: 0, gear: [], potions: 0 }), enemies: [] };
    const hazards = [{ kind: 'gas' as const, c: 1, r: 1, state: 'cracking' as const, crackMs: 300 }];
    expect(types(press({ ...run, dig: { ...run.dig!, hazards } }))).toEqual(['unstuck_no']);
  });

  it('does nothing while the exit asks', () => {
    const r = press({ ...testRun({ at: far }), status: 'exit_choice' });
    expect(r.player).toMatchObject(far);
    expect(r.events).toEqual([]);
  });
});
