import { afterEach, expect, it, vi } from 'vitest';
import { supplyGoal } from '@pixel-hotel/shared';
import { seedBarrowRoute, setWorldsRoute } from '../square/worldsRoute.ts';
import { afterHarvest } from './plantedSupply.ts';

const turnip = { seed: 'turnip_seed' } as const;
const potato = { seed: 'potato_seed' } as const;
afterEach(() => setWorldsRoute(() => false));

it('points at potato seeds while three turnips grow, leaving the bag empty', () => {
  const walk = vi.fn();
  setWorldsRoute(() => true, walk);
  const bag = Object.freeze({});
  const plan = afterHarvest(bag, [turnip, turnip, turnip]);
  expect(supplyGoal(plan, true)).toMatchObject({ crop: 'potato', go: 'square' });
  seedBarrowRoute(plan)?.();
  expect(walk.mock.calls).toEqual([['potato_seed']]);
  expect(bag).toEqual({});
});

it('sends nobody to the seller when both crops are planted or only a held seed is missing', () => {
  setWorldsRoute(() => true, vi.fn());
  const both = afterHarvest({}, [turnip, potato]);
  expect(supplyGoal(both, true)).toBeNull();
  expect(seedBarrowRoute(both)).toBeUndefined();
  const plantNext = afterHarvest({ potato_seed: 1 }, [turnip]);
  expect(supplyGoal(plantNext, true)?.go).toBe('land');
  expect(seedBarrowRoute(plantNext)).toBeUndefined();
});

it('counts only the minimum of a standing crop and ignores splices, trees and removed plants', () => {
  expect(afterHarvest({}, [turnip])).toEqual({ turnip: 2 });
  expect(afterHarvest({}, [{ ...turnip, with: potato.seed }, { seed: 'dirt_seed' }])).toEqual({});
  expect(supplyGoal(afterHarvest({}, [potato]), true)?.crop).toBe('turnip');
  expect(afterHarvest({}, [])).toEqual({});
});
