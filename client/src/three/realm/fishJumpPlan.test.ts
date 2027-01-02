import { BASE_CATCH_TYPES, FISH_TYPES, getCatchType, newGrid, R_WATER, setCell } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { JUMP_BUDGET, jumpSpecies, RING_SEGS } from './fishJumpPlan.ts';
import { jumpFishGeometry } from '../fx/fishCharms3d.ts';
import { RealmFishJumps3d } from './realmFishJumps3d.ts';

it('skips puddles, then uses the colours of fish that can bite in small water', () => {
  const g = newGrid(2, 42, 16);
  const x = g.x0 + 2, z = g.z0 + 2;
  const at = { x, y: 3.8, z };
  for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) setCell(g, x + dx, 3, z + dz, R_WATER);
  expect(jumpSpecies(g, {}, at, 1)).toBeNull();
  setCell(g, x + 1, 3, z + 1, R_WATER);
  const allowed = BASE_CATCH_TYPES.filter(c => c.kind === 'fish' && c.rank === 'common').map(c => c.icon.colors.slice(0, 2).join());
  const seen = new Set<string>();
  for (let n = 0; n < 32; n++) {
    const id = jumpSpecies(g, {}, at, n)!;
    const colors = getCatchType(id).icon.colors.slice(0, 2).join();
    expect(allowed).toContain(colors);
    seen.add(colors);
  }
  expect(seen.size).toBeGreaterThan(1);
});

it('keeps every jumping species solid and coloured within one mesh with both ripples', () => {
  for (const { id } of FISH_TYPES) {
    const fish = jumpFishGeometry(id);
    const p = fish.getAttribute('position');
    expect(p.count / 3 + RING_SEGS * 4, id).toBeLessThanOrEqual(JUMP_BUDGET.tris);
    expect(fish.getAttribute('color').count).toBe(p.count);
    expect(fish.index).toBeNull();
    const size = fish.boundingBox!.getSize(new THREE.Vector3());
    expect(size.x, id).toBeCloseTo(1);
    expect(size.y, id).toBeGreaterThan(0.08);
    expect(size.z, id).toBeGreaterThan(0.08);
  }
});

it('points the nose up on takeoff and down at landing, then leaves only ripples', () => {
  const g = newGrid(2, 42, 16);
  for (let x = 0; x < 12; x++) for (let z = 0; z < 12; z++) setCell(g, x + g.x0, 3, z + g.z0, R_WATER);
  const feet = { x: g.x0 + 5, z: g.z0 + 5 };
  const jumps = new RealmFishJumps3d(new THREE.Group(), true);
  jumps.set(g);
  expect(jumps.force(feet, 0)).toBe(true);
  const mesh = jumps.group.children[0] as THREE.Mesh;
  for (const t of [120, 580]) {
    jumps.update(t, feet, false, null, false);
    expect(jumps.stats().calls).toBe(1);
    const p = mesh.geometry.getAttribute('position');
    const n = mesh.geometry.drawRange.count - RING_SEGS * 6;
    const box = new THREE.Box3();
    for (let i = 0; i < n; i++) box.expandByPoint(new THREE.Vector3().fromBufferAttribute(p, i));
    // The first skin vertex is the nose.
    const middle = box.getCenter(new THREE.Vector3());
    expect(p.getZ(0)).toBeGreaterThan(middle.z);
    expect(Math.sign(p.getY(0) - middle.y)).toBe(t < 350 ? 1 : -1);
  }
  jumps.update(750, feet, false, null, false);
  expect(mesh.geometry.drawRange.count).toBe(2 * RING_SEGS * 6);
  jumps.update(1800, feet, false, null, false);
  expect(jumps.stats().calls).toBe(0);
});
