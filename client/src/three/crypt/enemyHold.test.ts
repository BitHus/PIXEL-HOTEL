import { describe, expect, it } from 'vitest';
import { ATTACK_AUTO_REACH, type DungeonInput, type DungeonRun } from '@pixel-hotel/shared';
import { createEnemyHold } from './enemyHold.ts';

const at = (d: number) => ({ timeMs: 0, carryMs: 0, player: { x: 0, y: 0, attackReadyAt: 0, attackHold: true }, enemies: [{ id: 7, kind: 'slime', hp: 5, x: d, y: 0 }] }) as unknown as DungeonRun;
const setup = () => {
  const sent: DungeonInput[] = [];
  return { sent, h: createEnemyHold((i) => sent.push(i)) };
};

describe('a finger on an enemy', () => {
  it('in reach: hits at the press, repeats until the finger lifts', () => {
    const { sent, h } = setup();
    h.down(at(10), 7, 0);
    expect(sent).toEqual([{ t: 'attack', id: 7, hold: true }]);
    h.step(at(10), 900);
    h.up(false);
    expect(sent.map((s) => s.t)).toEqual(['attack', 'attack_release']);
  });

  it('far off: a tap walks there and hits once', () => {
    const { sent, h } = setup();
    h.down(at(ATTACK_AUTO_REACH + 80), 7, 0);
    h.up(true);
    expect(sent).toEqual([{ t: 'click_enemy', id: 7 }]);
  });

  it('far off: a hold walks there, then keeps hitting', () => {
    const { sent, h } = setup();
    h.down(at(ATTACK_AUTO_REACH + 80), 7, 0);
    h.step(at(ATTACK_AUTO_REACH + 80), 100);
    expect(sent).toEqual([]);
    h.step(at(ATTACK_AUTO_REACH + 60), 320);
    h.step(at(ATTACK_AUTO_REACH - 1), 700);
    h.up(false);
    expect(sent.map((s) => s.t)).toEqual(['click_enemy', 'attack', 'attack_release']);
  });
});
