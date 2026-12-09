import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clusterShape, liteLook, mergeInto, mergeStatic, paletteFinish, SHADOW_GRID, SHADOW_ONLY_LAYER, shadowShape, staticMeshes } from './mergeStatic.ts';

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
  it('a vertex-colour material keeps its colours in the batch (trophies were drawn black in rooms); a part without colours gets white', () => {
    const vc = new THREE.MeshStandardMaterial({ vertexColors: true });
    const src = new THREE.Group();
    const a = box(vc, 1);
    const g = a.geometry as THREE.BufferGeometry;
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position!.count * 3).fill(0.5), 3));
    src.add(a, box(vc, 3));
    src.updateMatrixWorld(true);
    const out = mergeInto(staticMeshes(src), new THREE.Group());
    expect(out).toHaveLength(1);
    const col = (out[0]!.geometry as THREE.BufferGeometry).getAttribute('color');
    expect(col).toBeDefined();
    expect(col.getX(0)).toBeCloseTo(0.5);
    expect(col.getX(col.count - 1)).toBeCloseTo(1);
  });
});

describe('lite merge (GH-NEXT, the Grand Hotel)', () => {
  const tris = (g: THREE.BufferGeometry): number => (g.index ? g.index.count : g.attributes.position!.count) / 3;
  const rounded = (m: THREE.Material, x: number): THREE.Mesh => {
    const o = new THREE.Mesh(new RoundedBoxGeometry(1, 0.5, 0.4, 2, 0.04), m);
    o.position.x = x;
    o.castShadow = true;
    o.receiveShadow = true;
    return o;
  };

  it('rounded boxes keep one segment of rounding, the shadow goes to a plain-box proxy on the shadow-only layer', () => {
    expect(tris(liteLook(new RoundedBoxGeometry(1, 1, 1, 2, 0.04)))).toBe(108);
    expect(tris(shadowShape(new RoundedBoxGeometry(1, 1, 1, 2, 0.04)))).toBe(12);
    const a = new THREE.MeshStandardMaterial({ color: 0x884422, roughness: 0.85 });
    const root = new THREE.Group();
    root.add(rounded(a, 0), rounded(a, 2));
    mergeStatic(root, { lite: true });
    const drawn = root.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && !o.userData.shadowProxy);
    const proxy = root.children.find((o): o is THREE.Mesh => o instanceof THREE.Mesh && o.userData.shadowProxy === true)!;
    expect(drawn).toHaveLength(1);
    expect(drawn[0]!.castShadow).toBe(false);
    expect(drawn[0]!.receiveShadow).toBe(true);
    expect(tris(drawn[0]!.geometry)).toBe(216);
    expect(proxy.castShadow).toBe(true);
    expect(tris(proxy.geometry)).toBe(24);
    expect(proxy.layers.mask).toBe(1 << SHADOW_ONLY_LAYER);
    // Same place and size as the drawn parts.
    proxy.geometry.computeBoundingBox();
    expect(proxy.geometry.boundingBox!.min.x).toBeCloseTo(-0.5);
    expect(proxy.geometry.boundingBox!.max.x).toBeCloseTo(2.5);
  });

  it('plain lit colours share ONE vertex-colour material with the exact colours; glow and see-through keep their own', () => {
    const red = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.85 });
    const tan = new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.85 });
    const glow = new THREE.MeshStandardMaterial({ color: 0xffcc00, emissive: 0xffcc00, roughness: 0.85 });
    const glass = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 });
    expect(paletteFinish(red)).toBe(paletteFinish(tan));
    expect(paletteFinish(glow)).toBeNull();
    expect(paletteFinish(glass)).toBeNull();
    const root = new THREE.Group();
    root.add(box(red, 0), box(tan, 2), box(glow, 4), box(glass, 6));
    mergeStatic(root, { lite: true });
    const drawn = root.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && !o.userData.shadowProxy);
    expect(drawn).toHaveLength(3);
    const shared = drawn.find((m) => (m.material as THREE.MeshStandardMaterial).vertexColors)!;
    const col = shared.geometry.attributes.color as THREE.BufferAttribute;
    const pos = shared.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const c = pos.getX(i) < 1 ? red.color : tan.color;
      expect([col.getX(i), col.getY(i), col.getZ(i)]).toEqual([c.r, c.g, c.b].map((v) => Math.fround(v)));
    }
    expect((shared.material as THREE.MeshStandardMaterial).roughness).toBe(0.85);
    // The see-through glass casts nothing (as before); the glow box casts through the proxy.
    expect(drawn.every((m) => !m.castShadow)).toBe(true);
  });

  it('without lite nothing changes (default merge)', () => {
    const a = new THREE.MeshStandardMaterial();
    const root = new THREE.Group();
    root.add(rounded(a, 0));
    mergeStatic(root);
    const meshes = root.children as THREE.Mesh[];
    expect(meshes).toHaveLength(1);
    expect(meshes[0]!.castShadow).toBe(true);
    expect(meshes[0]!.material).toBe(a);
    expect(tris(meshes[0]!.geometry)).toBe(300);
  });

  it('clusterShape: a baked shape snaps to the grid, drops collapsed and repeated triangles, keeps its outline within one step', () => {
    const src = new RoundedBoxGeometry(0.6, 0.3, 0.6, 2, 0.02).toNonIndexed();
    const out = clusterShape(src, SHADOW_GRID);
    expect(tris(out)).toBeLessThan(tris(src) / 3);
    src.computeBoundingBox();
    out.computeBoundingBox();
    for (const k of ['x', 'y', 'z'] as const) {
      expect(Math.abs(out.boundingBox!.max[k] - src.boundingBox!.max[k])).toBeLessThanOrEqual(SHADOW_GRID / 2 + 1e-6);
      expect(Math.abs(out.boundingBox!.min[k] - src.boundingBox!.min[k])).toBeLessThanOrEqual(SHADOW_GRID / 2 + 1e-6);
    }
    expect(clusterShape(src)).toBe(clusterShape(src)); // cached per source
  });
});
