import { expect, it, vi } from 'vitest';
import type { Forge3dHooks } from './forge3d.ts';
import { lazyForge } from './lazyForge.ts';

const setup = vi.fn(() => ({ scene: {}, open: vi.fn(), tick: vi.fn() }));
vi.mock('./forge3d.ts', () => ({ setupForge3d: setup }));

it('does no work until a visit, ignores a stale visit and shares the scene across taps and visits', async () => {
  let here = true;
  const panels: { open: Forge3dHooks['panels']['open'] } = { open: null };
  const h = { here: () => here, panels } as Forge3dHooks;
  const forge = lazyForge(h, vi.fn());
  forge.tick(0);
  expect(forge.scene).toBeUndefined();
  expect(setup).not.toHaveBeenCalled();
  const stale = forge.open();
  here = false;
  await stale;
  expect(setup).not.toHaveBeenCalled();
  here = true;
  const switched = forge.open();
  panels.open = 'bag';
  await switched;
  expect(setup).not.toHaveBeenCalled();
  panels.open = 'stall';
  await Promise.all([forge.open(), forge.open()]);
  const made = setup.mock.results[0]!.value as ReturnType<typeof setup>;
  expect(made.open).toHaveBeenCalledTimes(1);
  await forge.open();
  expect(setup).toHaveBeenCalledTimes(1);
  expect(forge.scene).toBe(made.scene);
  expect(made.open).toHaveBeenCalledTimes(2);
});
