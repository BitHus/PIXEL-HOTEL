import { describe, expect, it } from 'vitest';
import { seedGrowMs, type Plant, type SeedId } from '@pixel-hotel/shared';
import { toolSlotsAt } from '../game/inventory3d.ts';
import { handTool, toolKind } from './realmInput3d.ts';
import { plantIsWet } from './realmPlants3d.ts';
import { BUCKET_TOOL } from './realmWater3d.ts';
import { CAN_REFUSALS, CAN_TOOL, canRefusal, hostOfTap, plantInFront, RAIN_POLL_MS, rainDue } from './realmWatering3d.ts';

const plant = (at: number, extra: Partial<Plant> = {}): Plant => ({ seed: 'turnip_seed' as SeedId, plantedAt: at, readyAt: at + seedGrowMs('turnip_seed'), ...extra });

describe('FV7 the watering can tool', () => {
  it('is its own tool kind and acts through the water hook (no punch, place or ghost)', () => {
    expect(toolKind(CAN_TOOL)).toBe('can');
    expect(handTool(toolKind(CAN_TOOL))).toBe(true);
    expect(handTool(toolKind(BUCKET_TOOL))).toBe(true);
    expect(handTool(toolKind(null))).toBe(false);
  });

  it('has a word for every watering refusal; cooldown says nothing', () => {
    for (const p of ['off', 'no_can', 'watered', 'ripe', 'spliced', 'no_plant', 'reach']) expect(CAN_REFUSALS[p]).toBeTruthy();
    expect(canRefusal('cooldown')).toBe('');
    expect(canRefusal('nonsense')).toBe('That does not work here.');
  });

  it('a tap on the host block or on the cell over it means that plant', () => {
    const plants = { '4,3,4': plant(0) };
    expect(hostOfTap(plants, { x: 4, y: 3, z: 4 })).toEqual({ x: 4, y: 3, z: 4 });
    expect(hostOfTap(plants, { x: 4, y: 4, z: 4 })).toEqual({ x: 4, y: 3, z: 4 });
    expect(hostOfTap(plants, { x: 5, y: 3, z: 4 })).toBeNull();
  });

  it('the Action button waters the plant ahead first, else the nearest young plant in reach; none when off', () => {
    const body = { x: 4.5, y: 4, z: 4.5 };
    const plants = { '5,3,4': plant(0), '4,3,6': plant(0), '3,3,4': plant(-10 * seedGrowMs('turnip_seed')) };
    expect(plantInFront(plants, body, { x: 1, z: 0 }, 10, true)).toEqual({ x: 5, y: 3, z: 4 });
    expect(plantInFront(plants, body, { x: -1, z: 0 }, 10, true)).toEqual({ x: 5, y: 3, z: 4 }); // ahead is ripe: the nearest young one
    expect(plantInFront(plants, body, { x: 1, z: 0 }, 10, false)).toBeNull();
    expect(plantInFront({ '5,3,4': plant(0, { watered: 'sprout' }) }, body, { x: 1, z: 0 }, 10, true)).toBeNull();
  });

  it('rain asks at once when it starts raining, then every RAIN_POLL_MS; never in other weather', () => {
    expect(rainDue('rain', null, 0)).toBe(true);
    expect(rainDue('rain', 0, RAIN_POLL_MS - 1)).toBe(false);
    expect(rainDue('rain', 0, RAIN_POLL_MS)).toBe(true);
    for (const w of ['clear', 'drizzle', 'snow', null] as const) expect(rainDue(w, null, 0)).toBe(false);
  });

  it('the wet soil patch shows while watered in the current stage only', () => {
    expect(plantIsWet(plant(0, { watered: 'sprout' }), 'sprout')).toBe(true);
    expect(plantIsWet(plant(0, { watered: 'sprout' }), 'small')).toBe(false);
    expect(plantIsWet(plant(0), 'sprout')).toBe(false);
  });

  it('hotbar tools fill the last empty slots, the last tool (the bucket) in the last one', () => {
    const at = toolSlotsAt(['dirt', null, 'stone', null, null], [{ id: CAN_TOOL }, { id: BUCKET_TOOL }]);
    expect([...at]).toEqual([[4, BUCKET_TOOL], [3, CAN_TOOL]]);
    expect([...toolSlotsAt(['dirt', null], [{ id: CAN_TOOL }, { id: BUCKET_TOOL }])]).toEqual([[1, BUCKET_TOOL]]);
    expect(toolSlotsAt([null, null], []).size).toBe(0);
  });
});
