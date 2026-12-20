import { expect, it } from 'vitest';
import {
  MATERIAL_TYPES, applyChange, bagHasRoomFor, bagSlotsOf, bonusesOf, createNewPlayer, decodeRealm,
  findSpawn, gainsSince, hitRealmPlant, newRealm, plantRealmSeed, realmKey, seededRng, stepRealmDrops,
  type GameState, type MaterialId,
} from '@pixel-hotel/shared';

function fullBag(stacked: boolean, seed: number) {
  const fresh = createNewPlayer();
  const slots = bagSlotsOf(bonusesOf(fresh.player));
  // Identical full bags except for one kind. Keep a seed stack open after planting in both.
  const materials: Partial<Record<MaterialId, number>> = { turnip_seed: 2, [stacked ? 'turnip' : 'potato']: 1 };
  for (const { id } of MATERIAL_TYPES) {
    if (Object.keys(materials).length === slots) break;
    if (id !== 'turnip' && id !== 'potato' && id !== 'turnip_seed') materials[id] = 1;
  }
  const state = { ...fresh, player: { ...fresh.player, materials }, realm: newRealm(fresh.realm.seed, undefined, 1) };
  const grid = decodeRealm(state.realm);
  const sp = findSpawn(grid);
  const feet = { x: sp.x + 0.5, y: sp.y, z: sp.z + 0.5 };
  const host = { x: sp.x + 1, y: sp.y - 1, z: sp.z };
  const planted = plantRealmSeed(state, grid, host, 'turnip_seed', 1000, feet);
  if (!planted.ok) throw new Error(planted.problem);
  const before = planted.state;
  expect(Object.values(before.player.materials).filter(n => n && n > 0)).toHaveLength(slots);
  expect(bagHasRoomFor(before, 'turnip')).toBe(stacked);
  const at = before.realm.plants[realmKey(host)]!.readyAt;
  const hit = hitRealmPlant(before, host, at, 0, seededRng(seed), feet);
  if (!hit.ok) throw new Error(hit.problem);
  const { roll } = hit;
  expect(roll.item).toBe('turnip');
  expect(roll.gems).toBeGreaterThan(0);
  const total = before.player.wallet.gems + roll.gems;
  const crop = hit.state.realm.drops.find(d => d.item === 'turnip')!;
  expect(crop.qty).toBe(roll.qty);
  expect(hit.state.player.wallet.gems).toBe(total);
  expect(hit.state.player.materials.turnip).toBe(before.player.materials.turnip);
  let frame = 0;
  let current = hit.state;
  const picked: number[] = [], full: number[] = [];
  const step = (away = false) => {
    for (let k = 0; k < 15; k++) {
      const result = stepRealmDrops(current, away ? { ...feet, x: feet.x + 10 } : feet, 100, at + ++frame * 100);
      current = result.state;
      expect(current.player.wallet.gems).toBe(total);
      expect(result.banked).toHaveLength(0);
      for (const d of result.picked) if (d.item === 'turnip') picked.push(d.id);
      for (const d of result.full) if (d.item === 'turnip') full.push(d.id);
    }
    return current;
  };
  const freeSlot = () => {
    // Remove only the spare kind, retaining all original ground drops and the real wallet.
    current = applyChange(current, { reason: 'debug', materials: { potato: -1 } }, at + frame * 100)!;
    expect(bagHasRoomFor(current, 'turnip')).toBe(true);
  };
  const checkFinal = (end: GameState) => {
    expect(picked).toEqual([crop.id]);
    expect(end.player.materials.turnip).toBe((before.player.materials.turnip ?? 0) + roll.qty);
    expect(end.realm.drops.some(d => d.id === crop.id)).toBe(false);
    expect(gainsSince(hit.state, end).some(g => g.itemId === 'gems')).toBe(false);
    expect(end.player.wallet.gems).toBe(total);
  };
  return { step, freeSlot, checkFinal, full, picked, crop };
}

it.each([13, 4])('keeps the turnip on the ground until a slot opens, then picks it up without a second gem payment (seed %i)', seed => {
  const run = fullBag(false, seed);
  const blocked = run.step();
  expect(run.full).toEqual([run.crop.id]);
  expect(run.picked).toEqual([]);
  expect(blocked.realm.drops.find(d => d.id === run.crop.id)).toMatchObject({ full: true, qty: run.crop.qty });
  run.step(true);
  run.freeSlot();
  run.step();
  run.step(true);
  run.checkFinal(run.step());
  expect(run.full).toEqual([run.crop.id]);
});

it.each([13, 4])('stacks a turnip in a full bag and pays no more gems when walking over the spot again (seed %i)', seed => {
  const run = fullBag(true, seed);
  run.checkFinal(run.step());
  run.step(true);
  run.checkFinal(run.step());
  expect(run.full).toHaveLength(0);
});
