import { afterEach, expect, it, vi } from 'vitest';
import { Box3, InstancedMesh, Mesh, Vector3 } from 'three';
import { createNewPlayer, doorRect, wallPieces } from '@pixel-hotel/shared';
import { U } from './kit.ts';
import * as kit from './kit.ts';
import { buildWorld } from './world.ts';
import { drawCalls } from './tavern/carryModels3d.ts';

afterEach(() => { vi.unstubAllGlobals(); });

function entrance() {
  // Geometry only. The room still draws its floor and wall textures during construction.
  const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) });
  const state = createNewPlayer();
  const room = state.rooms.find(r => r.id === state.tavern.roomId)!;
  const door = doorRect(room);
  const world = buildWorld(room);
  const sign = world.group.getObjectByName('tavern-sign')!;
  const bounds = (z: number, dt = 1) => {
    world.cutaway(0, z, dt);
    world.group.updateMatrixWorld(true);
    return new Box3().setFromObject(sign, true);
  };
  return { sign, world, room, bounds, left: door.x / U, right: (door.x + door.w) / U, wall: door.y / U };
}

it('keeps the tavern sign full size beside the doorway as the front wall lowers and rises', () => {
  const { sign, room, bounds, left, right, wall } = entrance();
  const low = bounds(1, 0); // First view snaps even before the first animation step.
  const yaw = sign.rotation.y;
  expect(sign.visible).toBe(true);
  expect(low.min.y).toBeCloseTo(0);
  expect(low.getCenter(new Vector3()).z).toBeGreaterThan(wall);
  const turning = bounds(-1, 1 / 18);
  expect(sign.rotation.y).toBeCloseTo(yaw);
  const high = bounds(-1);
  expect(sign.rotation.y).toBeCloseTo(yaw);
  expect(high.getCenter(new Vector3()).z).toBeLessThan(wall);
  expect(high.min.y).toBeGreaterThan(1);
  expect(sign.visible).toBe(true);
  const mount = wallPieces(room).find(p => p.side === 'front' && p.r + 1 === wall && p.c === Math.floor(sign.position.x));
  expect(mount?.window).toBe(false);
  for (const box of [low, turning, high, bounds(1)]) {
    expect(box.max.x < left || box.min.x > right).toBe(true);
    expect(box.min.x).toBeCloseTo(low.min.x);
    expect(box.max.y - box.min.y).toBeGreaterThan(0.9);
  }
  expect(drawCalls(sign)).toEqual({ main: 1, shadow: 1 });
  let triangles = 0;
  sign.traverseVisible(o => {
    if (o instanceof Mesh && !o.userData.shadowProxy) triangles += (o.geometry.index?.count ?? o.geometry.getAttribute('position').count) / 3;
  });
  // The sign uses 12 plain boxes. A rounded bevel on every part used to cost 940 triangles per pass.
  expect(triangles).toBeLessThanOrEqual(16 * 12);
});

it('gives the inside wall to a player decoration and restores the sign on removal', () => {
  const { sign, world, bounds, wall } = entrance();
  const { min, max } = bounds(-1);
  world.shellYield!([{ minX: min.x, maxX: max.x, minY: min.y, maxY: max.y, minZ: min.z, maxZ: wall }]);
  bounds(-1);
  expect(sign.visible).toBe(false);
  bounds(1);
  expect(sign.visible).toBe(true);
  bounds(-1);
  expect(sign.visible).toBe(false);
  world.shellYield!([]);
  bounds(-1);
  expect(sign.visible).toBe(true);
});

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
    world.cutaway(-1, 0, 1);
    expect(heights().slice(0, 3)).toEqual([0, 0, 0]);
  } finally { still.mockRestore(); }
});
