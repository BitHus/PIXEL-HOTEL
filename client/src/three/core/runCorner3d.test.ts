import { describe, expect, it } from 'vitest';
import type { DungeonRun } from '@pixel-hotel/shared';
import { LOOT_CLEAR_PAD, runBarKey, underRect } from './runCorner3d.ts';

describe('run corner: a chest under a corner disc (TESTER 4 DEC DAY 3 #6)', () => {
  const disc = { left: 350, top: 660, right: 402, bottom: 712 };
  it('counts a chest inside the disc or within the pad round it', () => {
    expect(underRect({ x: 376, y: 686 }, disc)).toBe(true);
    expect(underRect({ x: 350 - LOOT_CLEAR_PAD, y: 700 }, disc)).toBe(true);
    expect(underRect({ x: 340 - LOOT_CLEAR_PAD, y: 700 }, disc)).toBe(false);
    expect(underRect({ x: 376, y: 600 }, disc)).toBe(false);
  });
});

describe('P24-4: the run HUD is written only when something on it changes', () => {
  const run = { place: 'crypt', status: 'active', bag: { slots: [{ kind: 'material', id: 'bone', qty: 2 }, null], gold: 3, gems: 1 }, player: { x: 10, y: 10, hp: 20, maxHp: 30, potions: 1, food: ['bread'] }, timeMs: 0 } as unknown as DungeonRun;
  const alter = (f: (r: DungeonRun) => void): string => {
    const r = structuredClone(run);
    f(r);
    return runBarKey(r);
  };
  it('walking, time and a scratch keep the key', () => {
    expect(alter((r) => { r.player.x = 99; r.timeMs = 5000; r.player.hp = 19; })).toBe(runBarKey(run));
  });
  it('everything the bar shows changes it', () => {
    const base = runBarKey(run);
    const keys = [
      alter((r) => { r.bag.slots[0] = { kind: 'material', id: 'bone', qty: 3 }; }),
      alter((r) => { r.bag.slots[1] = { kind: 'material', id: 'bone', qty: 1 }; }),
      alter((r) => { r.bag.gold = 4; }), alter((r) => { r.bag.gems = 2; }), alter((r) => { r.player.potions = 0; }),
      alter((r) => { r.player.hp = 30; }), alter((r) => { r.player.food = []; }), alter((r) => { r.player.bagSlots = 14; }),
      alter((r) => { r.status = 'dead'; }), alter((r) => { r.place = 'mine'; }),
    ];
    expect(new Set([base, ...keys]).size).toBe(keys.length + 1);
  });
});
