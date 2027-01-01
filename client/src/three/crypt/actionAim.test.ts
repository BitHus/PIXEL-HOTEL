import { describe, expect, it } from 'vitest';
import { ACTION_KEEP_MS, blockCenter, newRun, type DungeonRun, type Enemy } from '@pixel-hotel/shared';
import { ActionAim, actionLabel, attackReady, FACING_MIN_PX, nextFacing } from './actionAim.ts';

const P = blockCenter(5, 5);
const foe = (id: number, dx: number, dy = 0): Enemy => ({ id, kind: 'slime', x: P.x + dx, y: P.y + dy, hp: 5, maxHp: 5 }) as unknown as Enemy;
function runWith(enemies: Enemy[]): DungeonRun {
  const r = newRun({ seed: 1, round: 2, xp: 0, gear: [], potions: 0 });
  // The exit far away and shut (a corner wall block), so 'Down' never shows here.
  return { ...r, enemies, chests: [], map: { ...r.map, exit: { c: 0, r: 0 } }, player: { ...r.player, x: P.x, y: P.y } };
}

describe('nextFacing', () => {
  it('the stick wins, then the movement, a tiny move keeps the old facing', () => {
    expect(nextFacing({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 5, y: 0 }, { x: -1, y: 0 })).toEqual({ x: -1, y: 0 });
    expect(nextFacing({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 5, y: 0 }, null)).toEqual({ x: 5, y: 0 });
    expect(nextFacing({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: FACING_MIN_PX / 2, y: 0 }, null)).toEqual({ x: 0, y: 1 });
  });
});

describe('ActionAim', () => {
  it('picks in the facing cone and keeps that target ACTION_KEEP_MS after a turn', () => {
    const r = runWith([foe(1, -20), foe(2, 40)]);
    const aim = new ActionAim();
    aim.reset(P);
    aim.track({ x: P.x + 3, y: P.y }, null); // moved right: faces right
    expect(aim.pick(r, 0)?.id).toBe(2);
    aim.track({ x: P.x, y: P.y }, null); // moved left: faces left, but the keep holds
    expect(aim.pick(r, ACTION_KEEP_MS - 1)?.id).toBe(2);
    expect(aim.ringTarget(r, ACTION_KEEP_MS - 1)?.id).toBe(2);
  });

  it('the ring ignores an unreachable kept enemy just like a press', () => {
    const r = runWith([foe(1, 70)]);
    const aim = new ActionAim();
    aim.reset(P);
    expect(aim.pick(r, 0)).toBeNull();
    expect(aim.ringTarget(r, 0)).toBeNull();
    aim.hit(1, 100);
    expect(aim.keep).toEqual({ id: 1, until: 100 + ACTION_KEEP_MS });
    aim.facing = { x: 1, y: 0 };
    const pair = runWith([foe(1, 70), foe(2, -20)]);
    expect(aim.ringTarget(pair, 110)?.id).toBe(2);
    expect(aim.keep?.id).toBe(1);
    expect(aim.pick(pair, 110)?.id).toBe(2);
  });

  it('lights the rim at the first ready millisecond with a target', () => {
    const r = runWith([foe(1, 20)]);
    r.player.attackReadyAt = 110;
    r.timeMs = 100;
    r.carryMs = 9;
    expect(attackReady(r)).toBe(false);
    r.carryMs++;
    expect(attackReady(r)).toBe(true);
    expect(attackReady({ ...r, enemies: [] })).toBe(false);
  });

  it('offers Smash only in reach and behind enemies and stairs', () => {
    const r = runWith([]);
    r.smash = { items: [{ id: 1, kind: 'urn', ...P }], stash: null };
    expect(actionLabel(r, false)).toBe('smash');
    expect(actionLabel({ ...r, enemies: [foe(1, 20)] }, false)).toBe('attack');
    expect(actionLabel({ ...r, player: { ...r.player, x: P.x + 200 } }, false)).toBe('none');
  });

  it('names the stair choice and final exit without changing enemy priority', () => {
    const r = newRun({ seed: 1, round: 2, xp: 0, gear: [], potions: 0 });
    const pos = blockCenter(r.map.exit.c, r.map.exit.r);
    const stairs = { ...r, floor: 1, maxFloors: 2, player: { ...r.player, ...pos }, enemies: [], chests: [] };
    expect(actionLabel(stairs, false)).toBe('stairs');
    expect(actionLabel({ ...stairs, smash: { items: [{ id: 2, kind: 'crate', ...pos }], stash: null } }, false)).toBe('stairs');
    expect(actionLabel({ ...stairs, place: 'mine' }, false)).toBe('down');
    for (const place of ['mine', 'crypt'] as const) {
      const last = { ...stairs, floor: 2, place };
      expect(actionLabel(last, true)).toBe('exit');
      expect(actionLabel({ ...last, enemies: [{ ...foe(1, 0), ...pos }] }, true)).toBe('attack');
    }
  });

  it('actionLabel: dig only when nothing else is there', () => {
    expect(actionLabel(runWith([]), true)).toBe('dig');
    expect(actionLabel(runWith([]), false)).toBe('none');
    expect(actionLabel(runWith([foe(1, 20)]), true)).toBe('attack');
  });
});
