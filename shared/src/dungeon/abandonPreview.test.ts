import { expect, it } from 'vitest';
import { seededRng } from '../rng.ts';
import { abandonPreviewLine } from './fallPreview.ts';
import { bagLoot } from './runBag.ts';
import { step } from './step.ts';
import { testRun } from './testRun.ts';

it('counts cache and ward protection, ground loot, lunch and odd gems exactly as abandoning does', () => {
  const run = testRun();
  run.bag.slots = [{ kind: 'material', id: 'bone', qty: 4 }];
  run.bag.gems = 5;
  run.player.food = ['potato_stew'];
  run.drops = [{ id: 1, item: 'crystal', qty: 1, rank: 'common', x: 300, y: 300, vx: 0, vy: 0, ageMs: 0, state: 'rest' }];
  run.caches = { floor: 1, total: 1, opened: 1, kept: [{ item: 'bone', qty: 2 }] };
  run.gate = { floor: 1, pick: 'ward' };
  expect(abandonPreviewLine(run)).toBe('You lose 1 item and 3 gems plus 1 packed meal. You keep 4 items and 2 gems.');
  const done = step(run, [{ t: 'abandon' }], 0, seededRng(1));
  expect(bagLoot(done.lost)).toEqual([{ item: 'bone', qty: 1 }, { item: 'potato_stew', qty: 1 }]);
  expect(done.lost.gems).toBe(3);
  expect(done.banked.gems).toBe(2);
  expect(bagLoot(done.banked).reduce((n, item) => n + item.qty, 0)).toBe(4);
});

it('never warns of loss for an empty or fully protected bag', () => {
  const run = testRun();
  expect(abandonPreviewLine(run)).toBe('You lose nothing.');
  run.bag.slots = [{ kind: 'material', id: 'bone', qty: 1 }];
  run.caches = { floor: 1, total: 1, opened: 1, kept: [{ item: 'bone', qty: 1 }] };
  expect(abandonPreviewLine(run)).toBe('You lose nothing. You keep 1 item.');
  expect(abandonPreviewLine({ ...run, heldFinds: [4] })).toBe('You lose the chest you picked up. You keep 1 item.');
  expect(abandonPreviewLine({ ...run, heldFinds: [4, 5] })).toBe('You lose the 2 chests you picked up. You keep 1 item.');
});
