// OW4: InstancedParts draws many proxy groups as one InstancedMesh per (geometry, material): counts, matrices, colours, growth, removal.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { InstancedParts, setInstColor } from './instancedParts.ts';

function template(): THREE.Group {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3), new THREE.MeshStandardMaterial());
  stem.castShadow = true;
  stem.position.y = 0.15;
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.1), new THREE.MeshStandardMaterial());
  leaf.position.set(0.05, 0.3, 0);
  leaf.name = 'leaf';
  g.add(stem, leaf);
  return g;
}

const instanced = (p: THREE.Object3D): THREE.InstancedMesh[] => p.children.filter((c): c is THREE.InstancedMesh => (c as THREE.InstancedMesh).isInstancedMesh);

describe('OW4 instanced parts', () => {
  it('100 clones of a 2-mesh plant = 2 instanced meshes (2 draw calls, not 200), each instance at its proxy world matrix', () => {
    const parent = new THREE.Group();
    const parts = new InstancedParts(parent);
    const t = template();
    const roots: THREE.Group[] = [];
    for (let i = 0; i < 100; i++) {
      const r = t.clone();
      r.position.set(i, 1, -i);
      r.rotation.y = i * 0.1;
      r.getObjectByName('leaf')!.rotation.z = i * 0.01; // per-proxy animation of a child
      parts.add(r);
      roots.push(r);
    }
    parts.sync();
    const ims = instanced(parent);
    expect(ims).toHaveLength(2);
    expect(parts.drawn).toBe(2);
    for (const im of ims) expect(im.count).toBe(100);
    const leafIm = ims.find((m) => m.name === 'leaf')!;
    const got = new THREE.Matrix4();
    leafIm.getMatrixAt(37, got);
    const want = roots[37]!.getObjectByName('leaf')!.matrixWorld;
    got.elements.forEach((v, i) => expect(v).toBeCloseTo(want.elements[i]!, 5));
    // The stem keeps its shadow flag.
    expect(ims.find((m) => m.name !== 'leaf')!.castShadow).toBe(true);
  });

  it('removing and hiding proxies shrinks the count; clear empties; dispose frees only the instance buffers', () => {
    const parent = new THREE.Group();
    const parts = new InstancedParts(parent);
    const t = template();
    const a = t.clone();
    const b = t.clone();
    parts.add(a);
    parts.add(b);
    parts.sync();
    parts.remove(a);
    b.getObjectByName('leaf')!.visible = false;
    parts.sync();
    const [stem, leaf] = [instanced(parent).find((m) => m.name !== 'leaf')!, instanced(parent).find((m) => m.name === 'leaf')!];
    expect(stem.count).toBe(1);
    expect(leaf.count).toBe(0);
    expect(leaf.visible).toBe(false);
    parts.clear();
    expect(parts.size).toBe(0);
    expect(parts.drawn).toBe(0);
    const geo = (t.children[0] as THREE.Mesh).geometry;
    let disposed = false;
    geo.addEventListener('dispose', () => (disposed = true));
    parts.dispose();
    expect(instanced(parent)).toHaveLength(0);
    expect(disposed).toBe(false);
  });

  it('a mesh with an instance colour gets it per instance (shared material, own tint)', () => {
    const parent = new THREE.Group();
    const parts = new InstancedParts(parent);
    const geo = new THREE.RingGeometry(0.2, 0.3, 8);
    const mat = new THREE.MeshBasicMaterial();
    for (const c of [0xff0000, 0x00ff00, 0x0000ff]) {
      const m = new THREE.Mesh(geo, mat);
      setInstColor(m, new THREE.Color(c).multiplyScalar(0.5));
      parts.add(m);
    }
    parts.sync();
    const [im] = instanced(parent);
    const c = new THREE.Color();
    im!.getColorAt(1, c);
    expect([c.r, c.g, c.b]).toEqual([0, 0.5, 0]);
  });

  it('grows past its first size and keeps what it held', () => {
    const parent = new THREE.Group();
    const parts = new InstancedParts(parent);
    const t = template();
    for (let i = 0; i < 70; i++) {
      const r = t.clone();
      r.position.x = i;
      parts.add(r);
    }
    parts.sync();
    const ims = instanced(parent);
    expect(ims).toHaveLength(2);
    const m = new THREE.Matrix4();
    ims[0]!.getMatrixAt(3, m);
    expect(new THREE.Vector3().setFromMatrixPosition(m).x).toBeCloseTo(3);
    ims[0]!.getMatrixAt(69, m);
    expect(new THREE.Vector3().setFromMatrixPosition(m).x).toBeCloseTo(69);
  });

  it('G2-1: a cull test leaves the proxies it does not need out of every bucket (same meshes, fewer instances)', () => {
    const parent = new THREE.Group();
    const parts = new InstancedParts(parent);
    const t = template();
    for (let i = 0; i < 40; i++) {
      const r = t.clone();
      r.position.set(i, 0, 0);
      parts.add(r);
    }
    parts.sync();
    const meshes = instanced(parent).length;
    expect(instanced(parent).every((im) => im.count === 40)).toBe(true);
    const asked: boolean[] = [];
    parts.cull = (box, casts) => {
      asked.push(casts);
      // The box is round the proxy's origin (x = its index): keep the first 10.
      return box.getCenter(new THREE.Vector3()).x < 9.5;
    };
    parts.sync();
    expect(instanced(parent).length).toBe(meshes);
    expect(instanced(parent).every((im) => im.count === 10)).toBe(true);
    expect(asked.every((c) => c)).toBe(true);
    parts.cull = () => false;
    parts.sync();
    expect(instanced(parent).every((im) => im.count === 0 && !im.visible)).toBe(true);
    parts.cull = null;
    parts.sync();
    expect(instanced(parent).every((im) => im.count === 40)).toBe(true);
  });
});
