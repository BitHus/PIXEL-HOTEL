import * as THREE from 'three';
import { expect, it } from 'vitest';
import { createNewPlayer } from '@pixel-hotel/shared';
import { beachRoute, tideSpots } from './beachMove.ts';
import { driftAt } from './beachSnow3d.ts';
import { createSnowLookout, lookoutPile, lookoutStand } from './snowLookout3d.ts';

it('keeps the pile on a reachable dry drift away from every tide', () => {
  expect(driftAt(...lookoutPile)).toBe('white');
  expect(beachRoute([0, -4.5], lookoutStand).at(-1)).toEqual(lookoutStand);
  const scene = new THREE.Scene();
  expect(createSnowLookout(scene, false)).toBeNull();
  expect(scene.children).toHaveLength(0);
  const man = createSnowLookout(scene, true)!;
  scene.updateMatrixWorld();
  const tap = ([x,z]: readonly [number, number]) =>
    man.hit(new THREE.Raycaster(new THREE.Vector3(x, 6, z), new THREE.Vector3(0, -1, 0)), new THREE.Vector3(x, 0, z));
  expect(tap(lookoutPile)).toBe(true);
  for (let i = 0; i < 80; i++) expect(tideSpots(i).some(tap)).toBe(false);
  man.advance();
  expect(tap([lookoutPile[0] + 1, lookoutPile[1]])).toBe(true);
  man.dispose();
});

it('builds in three taps, borrows a hat colour and resets on departure without taking the hat', () => {
  const scene = new THREE.Scene();
  const man = createSnowLookout(scene, true)!;
  const mesh = scene.children[0] as THREE.Mesh;
  const vertices = () => mesh.geometry.getAttribute('position').count;
  const pile = vertices();
  expect([man.advance(), man.advance(), man.advance()]).toEqual(['build','build','wave']);
  const bare = vertices();
  expect(bare).toBeGreaterThan(pile);
  expect(man.advance()).toBe('wave');
  expect(vertices()).toBe(bare);
  const player = createNewPlayer().player;
  const wardrobe = { ...player.wardrobe, straw_hat: 1 };
  man.wardrobe({ ...player, wardrobe }, 'straw_hat');
  man.advance();
  expect(vertices()).toBeGreaterThan(bare);
  expect(wardrobe.straw_hat).toBe(1);
  man.advance();
  expect(vertices()).toBe(bare);
  expect(scene.children).toHaveLength(1);
  man.dispose();
  expect(scene.children).toHaveLength(0);
  const next = createSnowLookout(scene, true)!;
  expect((scene.children[0] as THREE.Mesh).geometry.getAttribute('position').count).toBe(pile);
  next.dispose();
});
