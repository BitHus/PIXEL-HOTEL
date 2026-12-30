import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { decodeRealm, naturalLand, newRealm, type GameAPI } from '@pixel-hotel/shared';
import { createMidwinterLanterns3d, midwinterLightLine } from './midwinterLanterns3d.ts';

it('points to the remaining tasks after the last flower', () => {
  expect(midwinterLightLine(2, 3)).toContain('2 of 3');
  expect(midwinterLightLine(3, 3)).toContain('Menu > Midwinter');
});

it('can light a crystal after an interrupted walk and ignores stale arrivals', async () => {
  const grid = decodeRealm(naturalLand(newRealm(3, undefined, 2)));
  const x = Math.floor(grid.w / 2);
  const z = Math.floor(grid.d / 2);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-4, 4, 4, -4, 0.1, 150);
  const toast = vi.fn();
  let arrive!: (ok: boolean) => void;
  const walkArrive = vi.fn(() => new Promise<boolean>((resolve) => { arrive = resolve; }));
  const light = vi.fn().mockResolvedValueOnce({ ok: false, problem: 'reach' }).mockResolvedValue({ ok: true, lit: 1 });
  const api = {
    getMidwinter: async () => ({ open: true, lanterns: [0, 1, 2].map((i) => ({ x: x + i, z, lit: false })) }),
    lightMidwinterLantern: light,
  } as unknown as GameAPI;
  const layer = createMidwinterLanterns3d({
    api, scene, camera: () => camera, grid: () => grid, toast, walkArrive,
    faceTo: () => {}, fancy: () => false, lightColor: () => 'gold',
  });
  vi.stubGlobal('innerWidth', 360);
  vi.stubGlobal('innerHeight', 780);
  try {
    await layer.sync();
    camera.position.set(x + 0.5, 100, z + 0.5);
    camera.rotation.x = -Math.PI / 2;
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
    const at = { x: 180, y: 390 };
    const y = layer.list[0]!.y;
    // Same screen point, with a block in front and then just the supporting ground.
    expect(layer.press(at, { x, y: y + 2, z })).toBe(false);
    expect(light).not.toHaveBeenCalled();
    const tap = () => layer.press(at, { x, y: y - 1, z });
    expect(tap()).toBe(true);
    await vi.waitFor(() => expect(walkArrive).toHaveBeenCalledOnce());
    expect(tap()).toBe(true);
    await vi.waitFor(() => expect(layer.list[0]?.lit).toBe(true));
    arrive(true);
    await Promise.resolve();
    expect(light).toHaveBeenCalledTimes(2);
    expect(toast).toHaveBeenLastCalledWith(expect.stringContaining('1 of 3'));
    expect(tap()).toBe(true);
    expect(light).toHaveBeenCalledTimes(2);
  } finally {
    layer.reset();
    vi.unstubAllGlobals();
  }
});
