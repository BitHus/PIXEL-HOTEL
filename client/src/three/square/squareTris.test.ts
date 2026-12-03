// F7b: the castle square's triangle budget (docs/PLAN-CASTLE-SQUARE.md: 120 draw calls / 90k triangles). Counts the geometry the square
// builds (the baked solid + glow meshes, stalls, trees), plain and with the Midwinter dressing. Headless: no WebGL needed.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { applyChange, createNewPlayer, squareFestivalAt, squareScene, toSaveText, saveKey } from '@pixel-hotel/shared';
import { LocalGameAPI } from '../../api/localGameAPI.ts';
import { memoryStorage } from '../../api/saveStorage.ts';
import { buildStalls } from './stalls3d.ts';
import { buildSquareLife } from './squareLife3d.ts';
import { buildSquareWorld } from './squareWorld3d.ts';
import { setSquareFestival } from './squareFestival3d.ts';
import { squareRoom } from '@pixel-hotel/shared';


function triangles(root: THREE.Object3D): number {
  let n = 0;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh && !(o as THREE.Points).isPoints) return;
    if (!m.isMesh) return;
    const g = m.geometry as THREE.BufferGeometry;
    const per = g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0);
    n += (per / 3) * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1);
  });
  return Math.round(n);
}

// A no-op canvas: textures are drawn at build time, only their existence matters here.
const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
(globalThis as { document?: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

describe('castle square triangle budget', () => {
  it('plain and midwinter stay under the budget', async () => {
    const base = applyChange({ ...createNewPlayer(undefined, 0), playerCreated: true }, { reason: 'debug', gems: 500 }, 0)!;
    const api = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(base, 0) }), () => 1000, () => 0.5).api;
    const count = async (force: string | null): Promise<number> => {
      const festival = squareFestivalAt(Date.UTC(2026, 6, 15), force);
      setSquareFestival(festival);
      const parent = new THREE.Group();
      const world = buildSquareWorld(squareRoom());
      parent.add(world.group);
      buildStalls(parent, { ...(await api.getSquare()), festival });
      buildSquareLife(parent, squareScene(), 1, null, {});
      setSquareFestival(null);
      return triangles(parent);
    };
    const plain = await count(null);
    const winter = await count('midwinter');
    // The in-game ?stats count (docs/PLAN-CASTLE-SQUARE.md budget 90k) also holds the player, benches and shadow passes: about 35k above this
    // geometry count (tester 4 Dec night: 89.7k plain = 54.6k here, 95.8k Midwinter = 58.3k here). So 49.5k / 52k here = about 85k / 90k there.
    expect(plain).toBeLessThan(49_500);
    expect(winter).toBeLessThan(52_000);
  });
});
