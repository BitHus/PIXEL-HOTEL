// TOWN 10 DEC (FI-5): the park's draw-call cuts keep the same pieces, and the park grades by the town clock.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Fireflies, leafyTree } from './outdoorKit.ts';
import { createHourGrade, isNightSky } from '../square/townNight3d.ts';

const drawn = (root: THREE.Object3D): THREE.Mesh[] => {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh);
  });
  return out;
};

describe('TOWN 10 DEC park batching', () => {
  it('a leafy tree is 2 meshes (trunk, crown) and keeps its swaying crown group', () => {
    const t = leafyTree(1, 1);
    expect(drawn(t)).toHaveLength(2);
    const crown = t.getObjectByName('crown');
    expect(crown).toBeDefined();
    expect(drawn(crown!)).toHaveLength(1);
    // The crown still carries its three blob colours (vertex colours on one shared material).
    expect((drawn(crown!)[0]!.material as THREE.MeshStandardMaterial).vertexColors).toBe(true);
    expect(crown!.userData.dynamic).toBeUndefined();
  });
  it('fireflies are ONE instanced mesh that moves and blinks', () => {
    const f = new Fireflies({ x0: 0, z0: 0, x1: 10, z1: 8 }, 18, 8);
    const meshes = drawn(f.group);
    expect(meshes).toHaveLength(1);
    const m = meshes[0] as THREE.InstancedMesh;
    expect(m.count).toBe(18);
    const a = new THREE.Matrix4();
    const b = new THREE.Matrix4();
    m.getMatrixAt(3, a);
    f.update(2.5);
    m.getMatrixAt(3, b);
    expect(a.equals(b)).toBe(false);
  });
  it('the hour grade finds the stage once its anchor is in the scene, lights the day and gives the stage its own back', () => {
    const sc = new THREE.Scene();
    const hemi = new THREE.HemisphereLight('#6f7fc4', '#2a1a24', 1.5);
    const sun = new THREE.DirectionalLight('#8ea4ff', 1.1);
    sc.add(hemi, sun);
    const stageBg = new THREE.Color('#141a33');
    sc.background = stageBg;
    const park = new THREE.Group();
    const g = createHourGrade(park, () => 12.5);
    g.update(0.016); // not in a scene yet: nothing found, nothing changed
    expect(sc.background).toBe(stageBg);
    sc.add(park);
    g.update(0.016);
    expect(g.dark).toBe(0);
    expect(isNightSky(sc.background)).toBe(false);
    g.restore();
    expect(sc.background).toBe(stageBg);
    expect(hemi.intensity).toBe(1.5);
    expect(sun.intensity).toBe(1.1);
  });
});
