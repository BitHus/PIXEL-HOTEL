import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { createNewPlayer } from '@pixel-hotel/shared';
import { RoomView3d } from './roomView.ts';

it('rebuilds the snowy tavern yard in place without dropping furniture or doors', () => {
  const ctx = new Proxy({}, { get: (_t, p) => p === 'canvas' ? undefined : () => ({ data: new Uint8ClampedArray(64 * 64 * 4), width: 64 }) });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) });
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2027, 0, 5));
  try {
    const state = createNewPlayer(undefined, Date.now());
    const view = new RoomView3d(new THREE.Scene(), state.rooms.find(r => r.kind === 'shop')!, state.items);
    const { doors, items, world } = view;
    const snowy = () => view.world.group.getObjectByName('yard')?.userData.snow;
    expect(snowy()).toBe(true);
    clock.mockReturnValue(Date.UTC(2027, 0, 6));
    view.refreshSeason();
    expect(view.world).not.toBe(world);
    expect(world.group.parent).toBeNull();
    expect(snowy()).toBe(true);
    clock.mockReturnValue(Date.UTC(2027, 1, 1));
    view.refreshSeason();
    expect(snowy()).toBe(false);
    expect(view.items).toBe(items);
    expect(view.doors).toBe(doors);
  } finally {
    clock.mockRestore();
    vi.unstubAllGlobals();
  }
});
