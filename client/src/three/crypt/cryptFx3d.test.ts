import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CryptFx3d, lootLightLook, SHARD_TONES, shardAt, RARE_HOLD_S, rareHoldS, xpSparkAt, xpSparkCount } from './cryptFx3d.ts';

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

  it('a drop above common stands in light, rarer = taller, low in a fight; all pillars are one mesh, hidden without drops', () => {
    expect(lootLightLook('common', 1, false).h).toBe(0);
    const h = (['rare', 'ultra_rare', 'legendary'] as const).map((r) => lootLightLook(r, 1, false).h);
    expect(h[0]! < h[1]! && h[1]! < h[2]!).toBe(true);
    expect(lootLightLook('legendary', 1, true).h).toBeLessThan(h[0]!);
    const g = new THREE.Group();
    const fx = new CryptFx3d(g);
    const shown = (): THREE.InstancedMesh[] => g.children.filter((c) => c.visible && c instanceof THREE.InstancedMesh && c.count > 0) as THREE.InstancedMesh[];
    fx.loot(Array.from({ length: 20 }, (_, i) => ({ x: i, z: 0, rank: 'rare' as const, up: 1 })));
    expect(shown()).toHaveLength(1);
    expect(shown()[0]!.count).toBe(12);
    fx.clear();
    expect(shown()).toHaveLength(0);
  });
});

describe('C7: rare hold and xp sparks', () => {
  it('holds only for rare or better, never under reduced motion', () => {
    expect(rareHoldS('common', false)).toBe(0);
    expect(rareHoldS('rare', false)).toBe(RARE_HOLD_S);
    expect(rareHoldS('legendary', true)).toBe(0);
  });
  it('gives a few sparks per kill, none without xp or under reduced motion', () => {
    expect(xpSparkCount(0, false)).toBe(0);
    expect(xpSparkCount(5, false)).toBe(3);
    expect(xpSparkCount(500, false)).toBe(6);
    expect(xpSparkCount(20, true)).toBe(0);
  });
  it('starts on the body and ends on the player', () => {
    const from = { x: 2, y: 0.5, z: 3 };
    const to = { x: -1, z: 1 };
    expect(xpSparkAt(from, to, 1, 0)).toEqual(from);
    const end = xpSparkAt(from, to, 1, 1);
    expect(end.x).toBeCloseTo(to.x);
    expect(end.z).toBeCloseTo(to.z);
  });
});

it('1 JAN: the third blow throws one gold ring over the floor and dust behind the foe, and all of it goes away', () => {
  const g = new THREE.Group();
  const fx = new CryptFx3d(g);
  const idle = g.children.length;
  fx.slam({ x: 1, z: 1 }, 1, 0, false);
  const ring = g.children[idle]!;
  for (let i = 0; i < 12; i++) fx.update(1 / 60);
  expect(ring.scale.x).toBeGreaterThan(2.5);
  for (let i = 0; i < 60; i++) fx.update(1 / 60);
  expect(g.children.length).toBe(idle);
  fx.slam({ x: 1, z: 1 }, 1, 0, true);
  for (let i = 0; i < 12; i++) fx.update(1 / 60);
  expect(g.children.length).toBe(idle + 1); // reduced motion: the ring only, and small
  expect(g.children[idle]!.scale.x).toBeLessThan(2);
});
