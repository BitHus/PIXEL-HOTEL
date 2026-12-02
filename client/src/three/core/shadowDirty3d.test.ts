import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ShadowDirty3d } from './shadowDirty3d.ts';

const caster = (): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
  m.castShadow = true;
  return m;
};

describe('shadows only on change', () => {
  it('reports the first frame, then only real changes of casters', () => {
    const scene = new THREE.Scene();
    const a = caster();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshStandardMaterial());
    scene.add(a, floor);
    const d = new ShadowDirty3d();
    const step = (): boolean => {
      scene.updateMatrixWorld(true);
      return d.changed(scene);
    };
    expect(step()).toBe(true);
    expect(step()).toBe(false);
    a.position.x += 0.01;
    expect(step()).toBe(true);
    expect(step()).toBe(false);
    a.rotation.y = 0.5;
    expect(step()).toBe(true);
    // A non-caster moving never redraws the shadow.
    floor.position.y = -1;
    expect(step()).toBe(false);
    // A caster appearing, hiding, changing shape.
    const b = caster();
    scene.add(b);
    expect(step()).toBe(true);
    b.visible = false;
    expect(step()).toBe(true);
    (a.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    expect(step()).toBe(true);
    a.geometry = new THREE.BoxGeometry(2, 1, 1);
    expect(step()).toBe(true);
    expect(step()).toBe(false);
    d.force();
    expect(step()).toBe(true);
  });
  it('sees a skinned body move through its bones', () => {
    const scene = new THREE.Scene();
    const bone = new THREE.Bone();
    const g = new THREE.BoxGeometry(1, 1, 1);
    const n = g.attributes.position!.count;
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array(n * 4).fill(0), 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Array(n * 4).fill(0).map((_, i) => (i % 4 === 0 ? 1 : 0)), 4));
    const body = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial());
    body.castShadow = true;
    body.add(bone);
    body.bind(new THREE.Skeleton([bone]));
    scene.add(body);
    const d = new ShadowDirty3d();
    const step = (): boolean => {
      scene.updateMatrixWorld(true);
      return d.changed(scene);
    };
    step();
    expect(step()).toBe(false);
    bone.rotation.x = 0.3;
    expect(step()).toBe(true);
  });
  it('sees instance matrices and the shadow light', () => {
    const scene = new THREE.Scene();
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial(), 3);
    im.castShadow = true;
    const sun = new THREE.DirectionalLight();
    sun.castShadow = true;
    scene.add(im, sun);
    const d = new ShadowDirty3d();
    const step = (): boolean => {
      scene.updateMatrixWorld(true);
      return d.changed(scene);
    };
    step();
    expect(step()).toBe(false);
    im.setMatrixAt(1, new THREE.Matrix4().makeTranslation(0.2, 0, 0));
    expect(step()).toBe(true);
    sun.position.set(3, 9, 1);
    expect(step()).toBe(true);
    sun.castShadow = false;
    expect(step()).toBe(true);
  });
});
