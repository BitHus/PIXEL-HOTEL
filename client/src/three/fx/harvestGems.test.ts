import { afterEach, expect, it, vi } from 'vitest';
import {
  BUILD_CELL, DROP_POP_MS, GEMS_GAIN_ID, createNewPlayer, gain, gainsSince, hitRealmPlant, popHeight, realmKey,
  stepRealmDrops, type Plant,
} from '@pixel-hotel/shared';
import { CATCH_MS, createHarvestGems } from './harvestGems.ts';

const cell = { x: 4, y: 1, z: 2 };
const me = { x: 4.5, y: 2, z: 2.5 };
const plant: Plant = { seed: 'turnip_seed', plantedAt: 0, readyAt: 1000 };
const gem = gain(GEMS_GAIN_ID, 3, 'common');
afterEach(() => vi.useRealTimers());

it('gives the landed gem a single glint and returns to normal size before pickup', () => {
  const chips = createHarvestGems();
  const draw = vi.fn(), fly = vi.fn();
  chips.start(cell, plant, [gem], 0);
  for (const ms of [0, DROP_POP_MS, CATCH_MS - 85, CATCH_MS]) chips.draw(ms, me, draw, fly);
  expect(draw).toHaveBeenCalledTimes(3);
  const [start, ground, approaching] = draw.mock.calls;
  expect(ground![1] - start![1]).toBeGreaterThan(0.5);
  expect(ground![5]).toBeGreaterThan(start![5] * 1.3);
  expect(ground![6]).toBeGreaterThan(0);
  expect(approaching![6]).toBe(0);
  expect(approaching![5]).toBeCloseTo(start![5]);
  expect(fly.mock.calls).toEqual([[3]]);
});

it('shows a real crop payment once, beside the crop, without paying for the same harvest again on pickup', () => {
  const s = createNewPlayer();
  s.realm.plants[realmKey(cell)] = plant;
  const hit = hitRealmPlant(s, cell, 3000, 0, () => 0, null);
  if (!hit.ok) throw new Error(hit.problem);
  const credited = hit.state.player.wallet.gems - s.player.wallet.gems;
  expect(credited).toBeGreaterThan(0);
  expect(hit.state.realm.drops.some(d => d.item === 'turnip')).toBe(true);
  const all = gainsSince(s, hit.state);
  const chips = createHarvestGems();
  expect(chips.start(cell, plant, all, 0).some(g => g.itemId === GEMS_GAIN_ID)).toBe(false);
  expect(all.some(g => g.itemId === GEMS_GAIN_ID)).toBe(true);
  expect(chips.pending()).toBe(credited);
  const draw = vi.fn(), fly = vi.fn();
  const ageMs = DROP_POP_MS / 2;
  chips.draw(ageMs, me, draw, fly);
  expect(draw.mock.calls[0]![2]).toBeCloseTo(me.y + popHeight({ state: 'pop', ageMs }) / BUILD_CELL);
  chips.draw(DROP_POP_MS, me, draw, fly);
  expect(draw.mock.calls[1]![2]).toBe(me.y);
  chips.draw(CATCH_MS - 1, me, draw, fly);
  expect(draw.mock.calls[2]![2]).toBeCloseTo(me.y + 0.9, 1);
  expect(fly).not.toHaveBeenCalled();
  chips.draw(CATCH_MS, me, draw, fly);
  chips.draw(CATCH_MS + 10, me, draw, fly);
  expect(fly.mock.calls).toEqual([[credited]]);
  expect(chips.pending()).toBe(0);
  let picked = hit.state;
  for (let k = 1; k <= 20; k++) picked = stepRealmDrops(picked, me, 100, 3000 + k * 100).state;
  expect(picked.realm.drops).toHaveLength(0);
  expect(picked.player.wallet.gems).toBe(s.player.wallet.gems + credited);
  expect(gainsSince(hit.state, picked).some(g => g.itemId === GEMS_GAIN_ID)).toBe(false);
});

it('leaves other rewards alone, including unconfirmed and gem-free harvests', () => {
  const chips = createHarvestGems();
  const crop = gain('turnip');
  expect(chips.start(cell, undefined, [gem], 0)).toEqual([gem]);
  expect(chips.start(cell, { ...plant, with: 'turnip_seed' }, [gem], 0)).toEqual([gem]);
  expect(chips.start(cell, { ...plant, seed: 'dirt_seed' }, [gem], 0)).toEqual([gem]);
  expect(chips.start(cell, plant, [crop], 0)).toEqual([crop]);
  expect(chips.pending()).toBe(0);
  expect(chips.start(cell, plant, [crop, gem], 0)).toEqual([crop]);
  chips.clear();
});

it('hands two simultaneous credits to the counter separately, once each', () => {
  const chips = createHarvestGems(), fly = vi.fn();
  chips.start(cell, plant, [gem], 0);
  chips.start(cell, plant, [gem], 100);
  expect(chips.pending()).toBe(6);
  chips.draw(CATCH_MS, me, vi.fn(), fly);
  expect(chips.pending()).toBe(3);
  chips.draw(CATCH_MS + 100, me, vi.fn(), fly);
  expect(chips.pending()).toBe(0);
  expect(fly.mock.calls).toEqual([[3], [3]]);
});

it.each(['clear', 'timeout'])('discards the display on %s and never replays it after a reload', mode => {
  vi.useFakeTimers();
  const chips = createHarvestGems(), skipped = vi.fn(), fly = vi.fn();
  chips.onSkip(skipped);
  chips.start(cell, plant, [gem], 0);
  if (mode === 'clear') chips.clear();
  vi.advanceTimersByTime(1000);
  chips.draw(1000, me, vi.fn(), fly);
  expect(fly).not.toHaveBeenCalled();
  expect(skipped).toHaveBeenCalledOnce();
  expect(chips.pending()).toBe(0);
  expect(createHarvestGems().pending()).toBe(0);
});
