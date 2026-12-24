import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createMob } from './createMob.ts';
import { mirrored, solidFaces } from './facets.ts';

describe('facets', () => {
  it('a cube from six cuts: six closed faces that look outwards; a cut outside the solid leaves no face', () => {
    const faces = solidFaces([...mirrored([[0, 0, 1], [180, 0, 1], [90, 0, 1], [0, 90, 1], [0, -90, 1]]), [45, 0, 9]]);
    expect(faces.map((f) => f.length)).toEqual([4, 4, 4, 4, 4, 4]);
    for (const f of faces) {
      const [a, b, c] = f.slice(0, 3).map((p) => new THREE.Vector3(...p)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      expect(b.clone().sub(a).cross(c.sub(b)).dot(a)).toBeGreaterThan(0);
    }
  });
});

describe('Pebble Mite', () => {
  const mite = createMob('pebble_mite');
  const shown = (name: string): boolean => mite.root.getObjectByName(name)!.visible;
  const box = (hidden: number): THREE.Box3 => {
    mite.update({ t: 1, hidden });
    mite.root.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(mite.root);
  };
  it('hides as a stone: no legs, no face, lower, only the tip of the crystal; awake it stands on four legs with its face out', () => {
    const awake = box(0).max.y;
    expect(shown('head') && shown('leg-7865') && shown('leg70-65')).toBe(true);
    expect(box(1).max.y).toBeLessThan(awake - 0.3);
    expect(shown('head') || shown('leg-7865') || shown('leg70-65')).toBe(false);
  });
  it('the face is all inside the boulder when hidden (nothing cream pokes out)', () => {
    mite.update({ t: 1, hidden: 0.98 });
    mite.root.updateMatrixWorld(true);
    const of = (n: string): THREE.Box3 => new THREE.Box3().setFromObject(mite.root.getObjectByName(n)!);
    const face = of('head');
    const shell = new THREE.Box3().setFromObject(mite.root.getObjectByName('body:lit')!);
    expect(shell.containsBox(face)).toBe(true);
  });
});
