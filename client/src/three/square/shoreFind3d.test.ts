import * as THREE from 'three';
import { expect, it } from 'vitest';
import { beachTide } from '@pixel-hotel/shared';
import { createBeachScene } from './beachScene3d.ts';

it.each([true, false])('snow %s keeps one grounded mesh per tide item and hides collected items across refreshes', (snow) => {
  const scene = new THREE.Scene();
  const world = createBeachScene(scene, snow);
  const wave = beachTide({}, 12345678);
  const spots = [[-7, -2], [-5, 3], [1, 4], [6, 2]] as const;
  world.finds(wave, spots);
  const shapes = wave.items.map((id, i) => {
    const group = scene.getObjectByName('shore-' + id)!;
    expect(group.visible).toBe(false);
    world.reveal(id);
    expect(group.visible).toBe(true);
    expect(group.children).toHaveLength(1);
    expect([group.position.x, group.position.z]).toEqual(spots[i]);
    const bounds = new THREE.Box3().setFromObject(group);
    expect(bounds.min.y).toBeGreaterThan(-0.05);
    expect(bounds.max.y).toBeGreaterThan(0.06);
    expect(bounds.max.y).toBeLessThan(0.45); // drop-sized, not avatar-sized (owner 17 Dec)
    return group;
  });
  world.finds({ ...wave, slots: wave.slots.slice(1) }, spots);
  for (const i of wave.slots.slice(1)) world.reveal(wave.items[i]!);
  expect(shapes.map(s => s.visible)).toEqual([false, true, true, true]);
  const next = beachTide({}, wave.nextAt);
  world.finds(next, spots);
  for (const [i, id] of next.items.entries()) {
    const group = shapes[wave.items.indexOf(id)]!;
    expect(group.visible).toBe(false);
    world.reveal(id);
    expect(group.visible).toBe(true);
    expect([group.position.x, group.position.z]).toEqual(spots[i]);
  }
  world.dispose();
  expect(scene.children).toHaveLength(0);
});
