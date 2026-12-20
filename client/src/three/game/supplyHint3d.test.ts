// A4: the tapped-away supply line stays away until the missing thing changes.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameAPI, SupplyHint } from '@pixel-hotel/shared';
import { keyOf, setupSupplyHint3d, supplyLineMs, supplyLineOf } from './supplyHint3d.ts';

afterEach(() => vi.unstubAllGlobals());

function seedReturn() {
  const walk = vi.fn();
  const line = Object.assign(new EventTarget(), {
    classList: { toggle: vi.fn() }, hidden: true, textContent: '', setAttribute: vi.fn(),
  });
  vi.stubGlobal('document', {createElement: () => line});
  const ui = {append:vi.fn(), querySelector:()=>null};
  let busy = false, here = true, available = true;
  const api = {getPlayer:async()=>({materials:{}}), getTavern:async()=>({})} as unknown as GameAPI;
  const supply = setupSupplyHint3d({ui:ui as unknown as HTMLElement, api, inTavern:()=>here,
    busy:()=>busy, seedWalk:()=>available ? walk : null});
  return {walk, ui, ...supply, tap:()=>line.dispatchEvent(new Event('click')),
    panel:(v:boolean)=>busy=v, room:(v:boolean)=>here=v, ready:(v:boolean)=>available=v};
}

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
