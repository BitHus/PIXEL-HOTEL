import * as THREE from 'three';
import { DEFAULT_NEW_PLAYER } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { Character } from '../../character.ts';
import { lookOf } from '../look3d.ts';
import { ATTACH_NAMES } from './attach.ts';
import { headTopAt } from './heights.ts';
import { BLOCKY } from './proportions.ts';

const at = (o: THREE.Object3D): THREE.Vector3 => o.getWorldPosition(new THREE.Vector3());

it('every attach point stands on the doll where its name says, left and right mirrored', () => {
  const c = new Character(lookOf(DEFAULT_NEW_PLAYER.look), { x: 0, y: 0 }, 60, 1);
  const p = Object.fromEntries(ATTACH_NAMES.map((n) => [n, at(c.socket(n))])); // getWorldPosition updates the bones above it
  expect(p.headTop!.y).toBeCloseTo(headTopAt(BLOCKY, BLOCKY.hipY), 6);
  expect(p.footL!.y).toBeCloseTo(0, 6);
  expect(p.back!.z).toBeLessThan(0);
  expect(p.face!.z).toBeGreaterThan(p.chest!.z);
  const down = ['neck', 'shoulderR', 'elbowR', 'handR'].map((n) => p[n]!.y);
  expect([...down].sort((a, b) => b - a)).toEqual(down);
  for (const n of ['shoulder', 'elbow', 'hand', 'hip', 'knee', 'foot']) expect(p[`${n}L`]!.x).toBeCloseTo(-p[`${n}R`]!.x, 6);
  c.dispose();
});

it('what hangs on a socket follows the joint and stays on when the clothes change', () => {
  const look = lookOf(DEFAULT_NEW_PLAYER.look);
  const c = new Character(look, { x: 0, y: 0 }, 60, 1);
  const thing = new THREE.Object3D();
  c.socket('handL').add(thing);
  c.root.updateMatrixWorld(true);
  const rest = at(thing);
  c.gesture('cheer');
  for (let i = 0; i < 60; i++) c.update(1 / 60, i / 60);
  c.root.updateMatrixWorld(true);
  expect(at(thing).y).toBeGreaterThan(rest.y + 0.3);
  c.setLook({ ...look, top: 'tunic' });
  let found = false;
  c.root.traverse((o) => void (found ||= o === thing));
  expect(found).toBe(true);
  expect(c.socket('handL').children).toContain(thing);
  c.dispose();
});
