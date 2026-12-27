import { expect, it } from 'vitest';
import { newRun } from './dungeon/run.ts';
import { stopPoint } from './dungeon/stopPoint.ts';
import { fieldCard } from './fieldCard.ts';
import { SPLICE_BOOK_HINT } from './hints.ts';
import { pairKey } from './spliceData.ts';

it('does not invite a second seed on a song block', () => {
  const plant = { seed: 'song_block_seed', plantedAt: 0, readyAt: 120000 } as const;
  expect(fieldCard({ plant, now: 1000, found: [], watering: false }).lines.join(' ')).not.toContain('splice');
});

it('shows the thatch range only after discovery', () => {
  const plant = { seed: 'dirt_seed', with: 'planks_seed', plantedAt: 0, readyAt: 120000 } as const;
  const card = (found: string[]) => fieldCard({ plant, now: 130000, found, watering: false });
  expect(card([pairKey(plant.seed, plant.with)]).lines[0]).toContain('2 to 4');
  expect(card([]).lines[0]).toBe('Punch it to harvest.');
});

it('explains that a block splice only sometimes gives a seed', () => {
  expect(SPLICE_BOOK_HINT).toMatch(/blocks.*sometimes a seed/i);
});

it('warns about uneaten food with an empty bag and with protected loot', () => {
  const r = newRun({ seed: 5, round: 2, xp: 0, gear: [], potions: 0, life: true, food: ['potato_stew', 'roasted_turnip'] });
  expect(stopPoint(r)).toMatchObject({ carry: '2 meals', risk: { calm: false, text: 'You lose 2 meals' } });
  r.player.food.pop();
  r.bag.slots.push({ kind: 'material', id: 'bone', qty: 1 });
  r.caches = { floor: 1, total: 2, opened: 1, kept: [{ item: 'bone', qty: 1 }] };
  expect(stopPoint(r).risk).toEqual({ calm: false, text: 'You lose 1 meal, keep 1 item' });
});
