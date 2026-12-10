import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CryptFx3d, SHARD_TONES, shardAt } from './cryptFx3d.ts';

describe('crypt kill shards and light pillars (look only)', () => {
  it('a shard starts at its origin, never goes under the floor and is gone at the end of its life', () => {
    expect(shardAt(1, 3, 0, 0)).toMatchObject({ x: 0, y: 0, z: 0, s: 1 });
    for (let a = 0; a <= 0.85; a += 0.01) expect(shardAt(1.2, 3.4, -0.6, a).y).toBeGreaterThanOrEqual(0);
    expect(shardAt(1, 3, 0, 0.85).s).toBeCloseTo(0, 5);
    // It keeps moving away along its push after the bounce (never snaps back).
    expect(shardAt(1, 3, 0, 0.6).x).toBeGreaterThan(shardAt(1, 3, 0, 0.3).x);
  });

  it('every enemy kind has two tones', () => {
    for (const t of Object.values(SHARD_TONES)) expect(t).toHaveLength(2);
  });

  it('one instanced mesh for all bursts; pillars and dust are hidden again when done', () => {
    const g = new THREE.Group();
    const fx = new CryptFx3d(g);
    const before = g.children.length;
    fx.kill('slime', { x: 1, y: 0.6, z: 1 }, 1, 0, false);
    fx.kill('bone_king', { x: 2, y: 2, z: 2 }, 0, 1, false);
    fx.pillar({ x: 0, z: 0 }, '#feae34', 1.4);
    fx.update(0.05);
    const inst = g.children.find((c) => c instanceof THREE.InstancedMesh) as THREE.InstancedMesh;
    expect(inst.count).toBe(27);
    for (let i = 0; i < 80; i++) fx.update(0.05);
    expect(inst.count).toBe(0);
    expect(g.children.length).toBe(before);
    expect(g.children.filter((c) => c.visible && !(c instanceof THREE.InstancedMesh)).length).toBe(0);
  });
});
