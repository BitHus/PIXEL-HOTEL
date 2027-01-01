import * as THREE from 'three';
import { expect, it } from 'vitest';
import { FADE_OPACITY } from '../square/townFade3d.ts';
import { inWindow, treeFade, WILD_TREE_OPACITY } from './treeFade.ts';
import { buildParkWorld } from './woodsScene.ts';

it.each([1, 1 / 60])('keeps a nearby tree faded while standing still (dt: %s)', dt => {
  const geo = new THREE.BufferGeometry();
  const fade = treeFade(geo, [{
    box: new THREE.Box3(new THREE.Vector3(0.45, 0, -0.5), new THREE.Vector3(1.45, 3, 0.5)),
    start: 0, end: 1,
  }], { instances: true });
  const alpha = geo.getAttribute('aTreeOpacity');
  const me = new THREE.Vector3(0, 0.62, 0);
  const toCam = new THREE.Vector3(1, 0, 0);
  // The near face moves from 0.25 to 0.13 as the fade margin grows.
  for (let frame = 0; frame < 120; frame++) {
    fade(me, toCam, dt);
    if (frame >= 90) expect(alpha.getX(0)).toBeCloseTo(FADE_OPACITY, 2);
  }
});

it('opens the view at the park entrance after a quarter turn without walking, and closes it again', () => {
  const world = buildParkWorld({ snow: true, season: 'winter' });
  const camera = new THREE.OrthographicCamera(-5, 5, 10, -10, 0.1, 200);
  const faded = (z: number) => {
    camera.position.set(1, Math.sqrt(2 / 3), z);
    camera.lookAt(0, 0, 0);
    world.cull!(camera);
    let n = 0;
    for (const m of world.group.children) if (m.name === 'woods-trees' && m instanceof THREE.Mesh) {
      const a = m.geometry.getAttribute('aTreeOpacity').array;
      const some = a.includes(Math.round(WILD_TREE_OPACITY * 255));
      for (const g of m.children) expect(g.visible).toBe(some);
      for (const v of a) if (v < 255) n++;
    }
    return n;
  };
  const before = faded(1);
  expect(WILD_TREE_OPACITY).toBeLessThan(FADE_OPACITY);
  expect(faded(-1)).toBeGreaterThan(before);
  expect(faded(1)).toBe(before);
});

it('the window round the doll: a crown low before it goes, one beside, behind or far down the screen stays', () => {
  const me = new THREE.Vector3(0, 0.62, 0);
  const toCam = new THREE.Vector3(0, 0.5, Math.cos(Math.PI / 6));
  const tree = (x: number, z: number) => new THREE.Box3(new THREE.Vector3(x - 1, 0, z - 1), new THREE.Vector3(x + 1, 3.5, z + 1));
  expect(inWindow(tree(0, 7), me, toCam)).toBe(true);
  expect(inWindow(tree(2, 8), me, toCam)).toBe(true);
  expect(inWindow(tree(6, 7), me, toCam)).toBe(false);
  expect(inWindow(tree(2, 0.5), me, toCam)).toBe(false);
  expect(inWindow(tree(0, -4), me, toCam)).toBe(false);
  expect(inWindow(tree(0, 16), me, toCam)).toBe(false);
});

it.each([false, true])('a quarter turn fades only the blocking park tree and turning past it restores it (instances: %s)', instances => {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(18), 3));
  const count = instances ? 1 : 3;
  const fade = treeFade(geo, [2, 6].map((x, i) => ({
    box: new THREE.Box3(new THREE.Vector3(x - 0.5, 0, -0.5), new THREE.Vector3(x + 0.5, 3, 0.5)),
    start: i * count, end: (i + 1) * count,
  })), { instances });
  const alpha = geo.getAttribute('aTreeOpacity');
  const me = new THREE.Vector3(0, 0.62, 0);
  const turn = (x: number, z: number) => fade(me, new THREE.Vector3(x, 0.7, z).normalize(), 1 / 120);
  turn(0, 1);
  expect(alpha.getX(0)).toBe(1);
  turn(1, 0);
  expect(alpha.getX(0)).toBeLessThan(1);
  expect(alpha.getX(0)).toBeGreaterThan(FADE_OPACITY);
  for (let i = 0; i < 120; i++) turn(1, 0);
  for (let i = 0; i < count; i++) expect(alpha.getX(i)).toBeCloseTo(FADE_OPACITY, 2);
  expect(alpha.getX(count)).toBe(1);
  for (let i = 0; i < 120; i++) turn(0, -1);
  expect(alpha.getX(0)).toBe(1);
});
