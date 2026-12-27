import { expect, it } from 'vitest';
import { RUN_BAG_SLOTS } from '../config.ts';
import { seededRng } from '../rng.ts';
import { emptyRunBag } from './run.ts';
import { step } from './step.ts';
import { B, enemyAt, testRun } from './testRun.ts';

function defeatKing(full: boolean) {
  const run = testRun({ enemies: [{
    ...enemyAt(1, 80 + B, 80, 'bone_king'), hp: 5,
    boss: { phase: 3, n: 0, staggerMs: 0, off: [] },
  }] });
  run.bossPhases = true;
  run.player.attackMin = run.player.attackMax = 6;
  const chairs = Array.from({ length: run.player.bagSlots ?? RUN_BAG_SLOTS }, () => ({ kind: 'furniture', typeId: 'chair' } as const));
  expect(chairs.length).toBeGreaterThan(0);
  if (full) run.bag.slots = chairs;
  const result = step(run, [{ t: 'click_enemy', id: 1 }], 0, seededRng(1));
  expect(result.bossDefeated).toBe(true);
  return { result, chairs };
}

it.each(['death', 'abandon'])('banks the entire Bone King reward with a full bag before %s', (end) => {
  const reward = defeatKing(false).result.banked;
  expect(reward.slots.length).toBeGreaterThan(0);
  const { result, chairs } = defeatKing(true);
  const expected = { ...reward, slots: [...chairs, ...reward.slots] };
  expect(result.banked).toEqual(expected);
  expect(result.bag).toEqual(emptyRunBag());
  expect(result.drops ?? []).toEqual([]);
  expect(result.events.some(e => e.t === 'drop_full')).toBe(false);

  const foe = { ...enemyAt(2, 100, 80, 'skeleton'), windupMs: 100 };
  const ended = end === 'death'
    ? step({ ...result, player: { ...result.player, hp: 1 }, enemies: [foe] }, [], 100, seededRng(2))
    : step(result, [{ t: 'abandon' }], 0, seededRng(2));
  expect(ended.status).toBe('dead');
  expect(ended.banked).toEqual(expected);
  expect(ended.lost).toEqual(emptyRunBag());
});
