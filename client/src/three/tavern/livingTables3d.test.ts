// Living tables: a served guest's mug shows, the leftover shows empty, both are removed, and the models are pooled (no new geometry per serve).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Guest, Mess } from '@pixel-hotel/shared';
import { LivingTables3d } from './livingTables3d.ts';

const guest = (id: number, phase: Guest['phase']): Guest => ({ id, x: 100, y: 100, facing: 'down', seated: true, path: [], phase, order: { item: 'root_ale' } }) as unknown as Guest;
const leftover = (id: number): Mess => ({ id, seatUid: 1, seatIndex: 0, x: 120, y: 90, coins: 0, gems: 0, dish: 'root_ale' });

describe('LivingTables3d', () => {
  it('shows the served item while eating, the empty leftover after, then nothing', () => {
    const t = new LivingTables3d(new THREE.Scene());
    t.sync([guest(1, 'order')], []);
    expect(t.count).toBe(0);
    t.sync([guest(1, 'eat')], []);
    expect(t.count).toBe(1);
    t.sync([], [leftover(5)]);
    expect(t.count).toBe(1);
    t.sync([], []);
    expect(t.count).toBe(0);
  });

  it('pools: the same model object comes back, and nothing is pickable', () => {
    const scene = new THREE.Scene();
    const t = new LivingTables3d(scene);
    // TAVPERF: the pooled models live off the scene (the drawn layer is one merged batch of them).
    const root = (t as unknown as { hold: THREE.Group }).hold;
    t.sync([guest(1, 'eat')], []);
    const first = root.children[0]!;
    t.sync([], []);
    t.sync([guest(2, 'eat')], []);
    expect(root.children[0]).toBe(first);
    first.position.set(0, 0, 0);
    first.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0));
    expect(ray.intersectObject(first, true)).toHaveLength(0);
    t.drawn.updateMatrixWorld(true);
    expect(new THREE.Raycaster(new THREE.Vector3(100 / 32, 5, 100 / 32), new THREE.Vector3(0, -1, 0)).intersectObject(t.drawn, true)).toHaveLength(0);
  });
});
