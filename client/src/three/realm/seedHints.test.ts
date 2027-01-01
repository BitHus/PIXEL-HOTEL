import { expect, it } from 'vitest';
import { boostPlant, createNewPlayer, guideV2Hint, kindIndex, newGrid, pairKey, REALM_MAX, setCell, splice, type Plant } from '@pixel-hotel/shared';
import { companionSavingText, companionSpots, mixHint } from './seedHints.ts';

const young: Plant = { seed: 'turnip_seed', plantedAt: 1, readyAt: 20 };

it('reports the actual reduction of a freshly boosted crop and stays quiet without it', () => {
  const plant = { ...young, plantedAt: 0, readyAt: 100_000 };
  const boosted = boostPlant(plant, 0);
  const saved = (plant.readyAt - boosted.readyAt) / (plant.readyAt - plant.plantedAt);
  expect(companionSavingText(boosted)).toContain(`${saved * 100}%`);
  expect(companionSavingText(plant)).toBeNull();
  expect(companionSavingText({ ...boosted, with: 'potato_seed' })).toBeNull();
});

it('explains the green spots and the optional seed cost at the matching guide steps', () => {
  expect(guideV2Hint('plant_turnip')).toMatch(/green leaves.*faster/);
  expect(guideV2Hint('harvest_land')).toMatch(/seeds.*Replant/);
});

it('lights only reachable, free soil on the same level, once even between two partners', () => {
  const g = newGrid(1, 1, REALM_MAX);
  const realm = createNewPlayer().realm;
  realm.plants = { '4,3,4': young, '6,3,4': { ...young, companion: true }, '4,3,6': { ...young, with: 'stone_seed' } };
  for (const [x, z] of [[5,4], [4,5], [5,5], [5,6], [7,4]] as const) setCell(g, x, 3, z, kindIndex(g, 'dirt'));
  setCell(g, 4, 4, 5, kindIndex(g, 'stone'));
  setCell(g, 3, 3, 4, kindIndex(g, 'stone'));
  const spots = (x = 4) => companionSpots(realm, g, 'potato_seed', { x, y: 4, z: 4 }, 0, 0, 10);
  expect(spots(20)).toEqual([]);
  expect(spots()).toEqual([{ x: 5, y: 3, z: 4 }, { x: 7, y: 3, z: 4 }]);
  realm.plants['5,3,4'] = { ...young, seed: 'potato_seed' };
  expect(spots()).toEqual([{ x: 7, y: 3, z: 4 }]);
});

it('keeps new mixes secret, shows known ones in either order and clears on ripening', () => {
  const plant = { ...young, seed: 'dirt_seed' } as const;
  const found = [pairKey('stone_seed', plant.seed)];
  expect(mixHint(plant, 'stone_seed', [], 10)).toEqual({ icon: undefined, label: '?', hidden: true });
  expect(mixHint(plant, 'stone_seed', found, 10)).toMatchObject({ icon: splice(plant.seed, 'stone_seed'), hidden: false });
  expect(mixHint(plant, 'stone_seed', found, 20)).toBeNull();
  expect(mixHint({ ...plant, with: 'turnip_seed' }, 'stone_seed', found, 10)).toBeNull();
  expect(mixHint(plant, 'dirt_seed', found, 10)).toBeNull();
});

it('reveals only the outline after two discoveries and keeps special recipes hidden', () => {
  const found = [pairKey(young.seed, 'carrot_seed'), pairKey(young.seed, 'thatch_seed')];
  expect(mixHint(young, 'potato_seed', found, 10)).toEqual({
    icon: splice(young.seed, 'potato_seed'), label: '?', hidden: true,
  });
  expect(mixHint(young, 'dirt_seed', found, 10)).toEqual({ icon: undefined, label: '?', hidden: true });
});
