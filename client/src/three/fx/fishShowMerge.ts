// D14 FISH TO SHOW: one fish model (game/catchShow3d.ts buildFish3d, the same charm parts as its bag icon) merged into ONE mesh with
// vertex colours, so a fish in the aquarium costs one draw call instead of one per part. Look only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0 });
const tmpColor = new THREE.Color();

/** Bakes every mesh of `g` (its transforms included) into one geometry with a colour per vertex. Null when nothing could merge. */
export function mergeFishGeometry(g: THREE.Object3D): THREE.BufferGeometry | null {
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const geos: THREE.BufferGeometry[] = [];
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', src.getAttribute('position').clone());
    const nrm = src.getAttribute('normal');
    if (nrm) geo.setAttribute('normal', nrm.clone());
    src.dispose();
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial | undefined;
    tmpColor.copy(mat?.color ?? new THREE.Color('#ffffff'));
    const n = geo.getAttribute('position').count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([tmpColor.r, tmpColor.g, tmpColor.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geos.push(geo);
  });
  if (geos.length === 0) return null;
  const merged = mergeGeometries(geos, false);
  for (const x of geos) x.dispose();
  return merged;
}

/** One merged fish mesh (shared material; dispose only its geometry). */
export function mergedFishMesh(g: THREE.Object3D): THREE.Mesh | null {
  const geo = mergeFishGeometry(g);
  return geo ? new THREE.Mesh(geo, MAT) : null;
}
