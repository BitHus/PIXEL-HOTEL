import { afterEach, expect, it, vi } from 'vitest';
import { InstancedMesh } from 'three';
import { createNewPlayer } from '@pixel-hotel/shared';
import * as kit from './kit.ts';
import { buildWorld } from './world.ts';

afterEach(() => { vi.unstubAllGlobals(); });

function entrance() {
  // Geometry only. The room still draws its floor and wall textures during construction.
  const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) });
  const state = createNewPlayer();
  const room = state.rooms.find(r => r.id === state.tavern.roomId)!;
  return { world: buildWorld(room) };
}

it('raises only the hall flames as cheer grows and respects cutaways and reduced motion', () => {
  const { world } = entrance();
  const fire = world.group.children.find((o): o is InstancedMesh => o instanceof InstancedMesh && o.geometry.hasAttribute('aEmber'))!;
  const heights = () => {
    world.animate(1);
    return Array.from({ length: fire.count }, (_, i) => fire.instanceMatrix.array[i * 16 + 5]!);
  };
  const still = vi.spyOn(kit, 'reducedMotion').mockReturnValue(false);
  try {
    const base = heights();
    expect(base.length).toBeGreaterThan(3);
    world.hearthCheer!(1, 0.1);
    const rising = heights();
    world.hearthCheer!(1, 5);
    const full = heights();
    for (let i = 0; i < 3; i++) {
      expect(rising[i]).toBeGreaterThan(base[i]!);
      expect(rising[i]).toBeLessThan(full[i]!);
      expect(full[i]! / base[i]!).toBeCloseTo(1.18, 3);
    }
    expect(full.slice(3)).toEqual(base.slice(3));
    still.mockReturnValue(true);
    const steady = heights();
    world.hearthCheer!(0, 5);
    expect(heights()).toEqual(steady);
    still.mockReturnValue(false);
    world.cutaway(0, -1, 1); // SAVE 92: the hearth is in the back wall
    expect(heights().slice(0, 3)).toEqual([0, 0, 0]);
  } finally { still.mockRestore(); }
});
