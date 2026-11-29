// 3D performance: merges static meshes into ONE mesh per material (and shadow flag).
// Lights, flames (kit.flames), instanced meshes and any subtree marked userData.dynamic = true are never merged.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { flames } from '../kit.ts';

/** The meshes under root that may be merged. */
export function staticMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const keep = new Set<THREE.Object3D>(flames.map((f) => f.mesh));
  const found: THREE.Mesh[] = [];
  const walk = (o: THREE.Object3D): void => {
    if (o !== root && o.userData.dynamic) return;
    if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && !keep.has(o) && !Array.isArray(o.material)) found.push(o);
    for (const c of o.children) walk(c);
  };
  walk(root);
  return found;
}

/** Adds merged copies of `meshes` (world matrices must be current) to `into`, in into's space. Returns the new meshes. */
export function mergeInto(meshes: readonly THREE.Mesh[], into: THREE.Object3D): THREE.Mesh[] {
  into.updateMatrixWorld(true);
  const inv = into.matrixWorld.clone().invert();
  const groups = new Map<string, { mat: THREE.Material; cast: boolean; receive: boolean; geos: THREE.BufferGeometry[] }>();
  const m = new THREE.Matrix4();
  for (const o of meshes) {
    const src = o.geometry as THREE.BufferGeometry;
    const geo = src.index ? src.toNonIndexed() : src.clone();
    for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') geo.deleteAttribute(name);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((geo.attributes.position as THREE.BufferAttribute).count * 2), 2));
    geo.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
    const mat = o.material as THREE.Material;
    const key = `${mat.uuid}:${o.castShadow}:${o.receiveShadow}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { mat, cast: o.castShadow, receive: o.receiveShadow, geos: [] }));
    g.geos.push(geo);
  }
  const out: THREE.Mesh[] = [];
  for (const g of groups.values()) {
    const merged = mergeGeometries(g.geos, false);
    for (const x of g.geos) x.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, g.mat);
    mesh.castShadow = g.cast && !(g.mat as THREE.MeshStandardMaterial).transparent;
    mesh.receiveShadow = g.receive;
    into.add(mesh);
    out.push(mesh);
  }
  return out;
}

/** Merges root's static meshes in place (the originals leave the scene). Returns the draw calls saved. */
export function mergeStatic(root: THREE.Object3D): number {
  root.updateMatrixWorld(true);
  const found = staticMeshes(root);
  const made = mergeInto(found, root);
  for (const o of found) o.removeFromParent();
  return found.length - made.length;
}
