import * as THREE from 'three';
import { expect, it } from 'vitest';
import { BEACH_TIDE_MS, beachTide } from '@pixel-hotel/shared';
import { createBeachScene } from './beachScene3d.ts';
import { findLanding, TOWN_SHORE } from './shoreWave.ts';

it.each([true, false])('snow %s: each find washes up with a wave, rests grounded at its spot, and hides once collected', (snow) => {
  const scene = new THREE.Scene();
  const world = createBeachScene(scene, snow);
  const wave = beachTide({}, 12345678 * 1000);
  const turned = (wave.id * BEACH_TIDE_MS) / 1000;
  const spots = [[-7, 4.4], [-5, 5.2], [1, 4.8], [6, 4.5]] as const;
  // The tide just turned: nothing has washed up yet.
  world.finds(wave, spots, turned);
  wave.items.forEach((id, i) => {
    expect(scene.getObjectByName('shore-' + id)!.visible).toBe(false);
    expect(world.findPhase(i)).toBe('away');
  });
  const shapes = wave.items.map((id, i) => {
    const group = scene.getObjectByName('shore-' + id)!;
    const l = findLanding(TOWN_SHORE, turned, i, spots[i]![0], spots[i]![1]);
    // Riding in on the front: shown, seaward of its spot, not yet pickable.
    world.update(0, 0, 0, (l.rideS + l.landS) / 2);
    expect(world.findPhase(i)).toBe('riding');
    expect(group.visible).toBe(true);
    expect(group.position.z).toBeGreaterThan(spots[i]![1]);
    world.update(0, 0, 0, (l.landS + l.restS) / 2);
    expect(world.findPhase(i)).toBe('washed');
    world.update(0, 0, 0, l.restS + 0.5);
    expect(world.findPhase(i)).toBe('resting');
    expect(group.children).toHaveLength(1);
    expect([group.position.x, group.position.z]).toEqual(spots[i]);
    const bounds = new THREE.Box3().setFromObject(group);
    expect(bounds.min.y).toBeGreaterThan(-0.05);
    expect(bounds.max.y).toBeGreaterThan(0.06);
    expect(bounds.max.y).toBeLessThan(0.45); // drop-sized, not avatar-sized (owner 17 Dec)
    return group;
  });
  // Later in the tide (after a reload): every find already rests; a collected one is gone.
  const late = turned + 600;
  world.finds({ ...wave, slots: wave.slots.slice(1) }, spots, late);
  world.update(0, 0, 0, late);
  expect(shapes.map(s => s.visible)).toEqual([false, true, true, true]);
  const next = beachTide({}, wave.nextAt);
  world.finds(next, spots, next.id * BEACH_TIDE_MS / 1000);
  for (const id of next.items) expect(shapes[wave.items.indexOf(id)]!.visible).toBe(false);
  world.update(0, 0, 0, next.id * BEACH_TIDE_MS / 1000 + 600);
  for (const [i, id] of next.items.entries()) {
    const group = shapes[wave.items.indexOf(id)]!;
    expect(group.visible).toBe(true);
    expect([group.position.x, group.position.z]).toEqual(spots[i]);
  }
  world.dispose();
  expect(scene.children).toHaveLength(0);
});

it('the waves cost one mesh: the swash sits on the sand and replaces the old foam lap', () => {
  const scene = new THREE.Scene();
  const world = createBeachScene(scene, false);
  const swash = scene.getObjectByName('beach swash') as THREE.Mesh;
  expect(swash).toBeTruthy();
  world.update(0, 0, 0, 1_797_000_000.5);
  const box = new THREE.Box3().setFromObject(swash);
  expect(box.max.y).toBeLessThan(0.03);
  expect(box.min.z).toBeGreaterThan(TOWN_SHORE.rest(0) - TOWN_SHORE.maxRun - 0.6);
  // BIG-BEACH-2 slice 2: the coast walk's stretch rides in the same mesh (cove 2178 + coast 880 triangles).
  expect(swash.geometry.index!.count / 3).toBeLessThan(3200);
  world.dispose();
});
