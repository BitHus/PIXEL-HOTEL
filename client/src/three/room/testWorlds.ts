// TEST KIT: every building (one room, one shell plan) is really built once per test file and then reused, where the game builds it again each
// time a wall item changes the plan. For tests that place many things in few rooms: building the shell is most of their time.
// Use: vi.mock('../world.ts', async (original) => (await import('./testWorlds.ts')).keepWorlds(await original()));
import * as THREE from 'three';
import type { World } from '../world.ts';

type WorldModule = typeof import('../world.ts');

export function keepWorlds(real: WorldModule): WorldModule {
  const kept = new Map<string, World>();
  return {
    ...real,
    buildWorld: (room, wallItems = []) => {
      const key = `${JSON.stringify(room)}|${real.shellPlanKey(real.shellPlan(room, wallItems))}`;
      let world = kept.get(key);
      if (!world) {
        world = real.buildWorld(room, wallItems);
        // The room disposes a building it swaps out; this one comes back. (Other meshes only tell the graphics card, which a test has not.)
        world.group.traverse((o) => {
          if (o instanceof THREE.BatchedMesh) o.dispose = () => o;
        });
        kept.set(key, world);
      }
      return world;
    },
  };
}
