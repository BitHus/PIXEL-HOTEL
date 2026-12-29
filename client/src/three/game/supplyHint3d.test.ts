// A4: the tapped-away supply line stays away until the missing thing changes.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameAPI, SupplyHint } from '@pixel-hotel/shared';
import { keyOf, plantingLine, setupSupplyHint3d, supplyLineMs, supplyLineOf } from './supplyHint3d.ts';

afterEach(() => vi.unstubAllGlobals());

function seedReturn(overrides = {}, warnLowAle = vi.fn((_line: string) => false)) {
  const walk = vi.fn();
  const line = Object.assign(new EventTarget(), {
    classList: { toggle: vi.fn() }, hidden: true, textContent: '', setAttribute: vi.fn(),
  });
  vi.stubGlobal('document', {createElement: () => line});
  const ui = {append:vi.fn(), querySelector:()=>null};
  let busy = false, here = true, available = true;
  const api = {getPlayer:async()=>({materials:{}}), getTavern:async()=>({}), getMenu:async()=>[], ...overrides} as unknown as GameAPI;
  const supply = setupSupplyHint3d({ui:ui as unknown as HTMLElement, api, inTavern:()=>here,
    busy:()=>busy, seedWalk:()=>available ? walk : null, warnLowAle});
  return {walk, ui, ...supply, tap:()=>line.dispatchEvent(new Event('click')),
    panel:(v:boolean)=>busy=v, room:(v:boolean)=>here=v, ready:(v:boolean)=>available=v};
}

it('gives the frog one warning when quiet, counting the turnips in the garden', async () => {
  const warn = vi.fn((_line: string) => true);
  const s = seedReturn({
    getFarm: async () => ({ land: { growing: 1 } }),
    getRealm: async () => ({ realm: { plants: [{ seed: 'turnip_seed' }] } }),
    getTavern: async () => ({
      taps: [{ standUid: 1, slot: 0, drink: 'root_ale', mugs: 2 }],
      brews: [], cooks: [], guests: [], stash: [],
    }),
  }, warn);
  s.ready(false);
  s.panel(true);
  s.tick(0);
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(warn).not.toHaveBeenCalled();
  s.panel(false);
  for (const at of [2000, 4000]) {
    s.tick(at);
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  expect(warn).toHaveBeenCalledExactlyOnceWith('2 mugs left! Get potatoes for root ale.');
});

it('keeps the original advice for an empty garden and splices, uses potato seeds already owned', () => {
  const base: SupplyHint = {kind:'plant', item:'turnip', line:'Out of turnips: plant seeds on your land'};
  expect(plantingLine(base, {turnip_seed:3}, [])).toBe(base);
  expect(plantingLine(base, {}, [{seed:'turnip_seed', with:'potato_seed'}])).toBe(base);
  expect(plantingLine(base, {potato_seed:1}, [{seed:'turnip_seed'}])).toMatchObject({
    kind:'plant', item:'potato', line:'Plant potato seeds on your land',
  });
});

it('points to the menu for disabled stock, then to the counter when the last plate is reserved', async () => {
  const dish = 'roasted_turnip';
  let on = false;
  const s = seedReturn({
    getPlayer: async () => ({ materials: { [dish]: 1 } }),
    getMenu: async () => [{ id: dish, on }],
    getTavern: async () => ({
      taps: [], cooks: [], brews: [], stash: [{ dish, plates: 1 }],
      guests: on ? [{ phase: 'order', order: { item: dish } }] : [],
    }),
  });
  s.ready(false);
  s.tick(0);
  await new Promise(resolve => setTimeout(resolve, 0));
  s.tick(1);
  expect(s.shown()).toContain('Register → Menu');
  on = true;
  s.tick(2000);
  await new Promise(resolve => setTimeout(resolve, 0));
  s.tick(2001);
  expect(s.shown()).toContain('food counter');
});

it('only checks standing crops once per short visit and waits quietly for both crops', async () => {
  let mugs = 1;
  const plants = [{seed:'turnip_seed'}];
  const getRealm = vi.fn(async () => ({realm:{plants}}));
  const getFarm = vi.fn(async () => ({land:{growing:plants.length}}));
  const s = seedReturn({getRealm, getFarm, getTavern:async()=>({brews:[], cooks:[], taps:[{mugs, drink:'root_ale'}], stash:[]})});
  s.ready(false);
  const poll = async (ms: number) => {
    s.tick(ms);
    await new Promise(resolve => setTimeout(resolve, 0));
    s.tick(ms + 1);
  };
  await poll(0);
  expect(getFarm).not.toHaveBeenCalled();
  mugs = 0;
  await poll(2000);
  await poll(4000);
  expect(s.shown()).toBe('Potato seeds at the Seed Barrow');
  expect(getRealm).toHaveBeenCalledOnce();
  expect(getFarm).toHaveBeenCalledOnce();
  s.room(false);
  s.tick(4100);
  plants.push({seed:'potato_seed'});
  s.room(true);
  s.tick(4200);
  expect(s.shown()).toBeNull();
  await poll(4300);
  expect(getRealm).toHaveBeenCalledTimes(2);
  expect(s.shown()).toBeNull();
});

it('reuses one supply button, waits while looking in the bag and never auto-walks', () => {
  const s = seedReturn();
  s.tick(0);
  expect(s.shown()).toBe('Walk to garden');
  s.panel(true);
  s.tick(100);
  expect(s.shown()).toBeNull();
  s.tap();
  s.panel(false);
  s.tick(9000);
  expect(s.shown()).toBe('Walk to garden');
  expect(s.ui.append).toHaveBeenCalledTimes(1);
  expect(s.walk).not.toHaveBeenCalled();
  s.tap();
  s.tick(9010);
  s.tap();
  expect(s.walk).toHaveBeenCalledOnce();
  expect(s.shown()).toBeNull();
});

it('rechecks stock, room and an interrupted route even for a late click', () => {
  const s = seedReturn();
  s.tick(0);
  s.ready(false);
  s.tap();
  s.tick(1);
  expect(s.shown()).toBeNull();
  s.ready(true);
  s.tick(2);
  s.room(false);
  s.tap();
  s.tick(3);
  expect(s.walk).not.toHaveBeenCalled();
  expect(s.shown()).toBeNull();
});

const turnips: SupplyHint = { kind: 'grow', item: 'turnip', line: 'Out of turnips: grow more on your land' };

describe('supplyLineOf', () => {
  it('shows the line, hides a dismissed one, speaks again for another missing thing', () => {
    expect(supplyLineOf(null, null)).toBeNull();
    expect(supplyLineOf(turnips, null)).toBe(turnips.line);
    expect(supplyLineOf(turnips, keyOf(turnips))).toBeNull();
    expect(supplyLineOf({ ...turnips, kind: 'plant', line: 'Out of turnips: plant seeds on your land' }, keyOf(turnips))).toBe('Out of turnips: plant seeds on your land');
  });
});

// OP-2 (owner 17 Dec): the line goes away by itself after its reading time (it stayed on screen for good).
describe('supplyLineMs', () => {
  it('keeps the line a few seconds, never for good', () => {
    const ms = supplyLineMs('Out of turnips: plant seeds on your land');
    expect(ms).toBeGreaterThanOrEqual(4000);
    expect(ms).toBeLessThanOrEqual(10000);
  });
});

it('27 Dec: no seed in the bag and none of that crop on the land: buy seeds, never "grow more" on a bare field', () => {
  const potatoes: SupplyHint = { kind: 'grow', item: 'potato', line: 'Out of potatoes: grow more on your land' };
  const buy = { kind: 'buy', item: 'potato', line: 'Out of potatoes: buy seeds in the square' };
  expect(plantingLine(potatoes, {}, [])).toEqual(buy);
  expect(plantingLine(potatoes, {}, [{ seed: 'dirt_seed' }])).toEqual(buy);
  expect(plantingLine(potatoes, { turnip: 2 }, [{ seed: 'potato_seed' }])).toBeNull();
});
