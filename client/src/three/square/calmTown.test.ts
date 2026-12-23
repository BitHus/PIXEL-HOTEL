// CALM TOWN 23 DEC: the town's vertex colours lose their two ends (near-black timber, paper white snow); everything between stays as drawn.
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { calmTown } from './squareWorld3d.ts';

const run = (rgb: number[], snowy: boolean, times = 1): number[] => {
  const geo = new THREE.BufferGeometry().setAttribute('color', new THREE.BufferAttribute(new Float32Array(rgb), 3));
  const group = new THREE.Group().add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial()));
  for (let i = 0; i < times; i++) calmTown(group, snowy);
  return [...(geo.getAttribute('color').array as Float32Array)];
};

it('lifts near-black, caps white only under snow, leaves the middle alone', () => {
  const red = [0.6, 0.03, 0.05];
  expect(run([0.01, 0.01, 0.02], false).every((v) => v > 0.04)).toBe(true);
  expect(run([1, 1, 1], false)).toEqual([1, 1, 1]);
  const snow = run([1, 1, 1], true);
  expect(Math.max(...snow)).toBeLessThan(0.75);
  expect(snow[2]!).toBeGreaterThan(snow[0]!); // a blue-white
  expect(run([1, 1, 1], true, 2)).toEqual(snow);
  red.forEach((v, i) => expect(run(red, true)[i]).toBeCloseTo(v));
});
