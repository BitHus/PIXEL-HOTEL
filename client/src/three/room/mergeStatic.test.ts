import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { mergeInto, mergeStatic, staticMeshes } from './mergeStatic.ts';

const box = (m: THREE.Material, x: number): THREE.Mesh => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m);
  o.position.x = x;
  o.castShadow = true;
  return o;
};

describe('mergeStatic (3D draw calls)', () => {
  it('merges meshes into one per material and keeps dynamic subtrees and lights', () => {
    const a = new THREE.MeshStandardMaterial();
    const b = new THREE.MeshStandardMaterial();
    const root = new THREE.Group();
    root.add(box(a, 0), box(a, 2), box(b, 4), new THREE.PointLight());
    const dyn = new THREE.Group();
    dyn.userData.dynamic = true;
    dyn.add(box(a, 6));
    root.add(dyn);
    mergeStatic(root);
    const meshes = root.children.filter((o) => o instanceof THREE.Mesh);
    expect(meshes).toHaveLength(2);
    expect(root.children.some((o) => o instanceof THREE.PointLight)).toBe(true);
    expect(dyn.children).toHaveLength(1);
    const merged = meshes.find((m) => m.material === a)!;
    merged.geometry.computeBoundingBox();
    expect(merged.geometry.boundingBox!.max.x).toBeCloseTo(2.5);
    expect(merged.castShadow).toBe(true);
  });
  it('mergeInto copies without touching the sources', () => {
    const a = new THREE.MeshStandardMaterial();
    const src = new THREE.Group();
    src.add(box(a, 1), box(a, 3));
    src.updateMatrixWorld(true);
    const into = new THREE.Group();
    expect(mergeInto(staticMeshes(src), into)).toHaveLength(1);
    expect(src.children).toHaveLength(2);
  });
});
