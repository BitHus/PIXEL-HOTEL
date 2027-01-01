import { afterEach, expect, it, vi } from 'vitest';
import { southBeachRoom } from '@pixel-hotel/shared';
import { createNextCast } from '../game/lineGuards.ts';
import { setupInputRouter3d, type InputRouter3dHooks } from './inputRouter3d.ts';
import type { attachInput } from './input.ts';

let input: Parameters<typeof attachInput>[1];
vi.mock('./input.ts', () => ({ attachInput: (_: unknown, acts: typeof input) => { input = acts; } }));
vi.mock('./stick3d.ts', () => ({ createStick3d: () => ({}) }));
vi.mock('../game/stickWalk3d.ts', () => ({ setupStickWalk3d: () => ({}) }));
afterEach(() => { vi.unstubAllGlobals(); });

it.each([{ kind: 'lakeside' }, southBeachRoom()])('a floor tap cancels a delayed cast in $kind', (room) => {
  vi.stubGlobal('addEventListener', vi.fn());
  let ready = false;
  const next = createNextCast(() => ready);
  const cast = vi.fn();
  const walk = vi.fn(async () => null);
  const floor = { x: 32, y: 64 };
  const miss = () => false;
  setupInputRouter3d({
    api: { walk }, panels: { open: null }, rig: { acted() {} }, modes: { moveMode: () => 'both' },
    view: { room, groundPoint: () => floor, floorPoint: () => floor }, me: { c: {} },
    lake: { dropNextCast: next.drop }, rayAt: () => ({}), walked() {}, answer() {},
    build: { tap: miss }, cat: { tap: miss }, blocks: { handAt: miss, tap: miss }, usables: { tap: miss },
    forgive: { guideDoorAt: () => null, aim: (at: unknown) => at },
    places: { current: { tap: miss }, tapDoor: miss },
  } as unknown as InputRouter3dHooks);
  expect(next.now(cast)).toBe(false);
  input.tap({ x: 100, y: 200 });
  expect(walk).toHaveBeenCalledWith(floor);
  ready = true;
  next.frame();
  expect(cast).not.toHaveBeenCalled();
});
