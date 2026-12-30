// D14 FISH TO SHOW: one fish model (game/catchShow3d.ts buildFish3d) merged into ONE mesh with vertex colours (and its own picture), so a
// fish in the aquarium costs one draw call instead of one per part. Look only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0 });
const tmpColor = new THREE.Color();

/** Bakes every mesh of `g` (its transforms included) into one geometry with a colour per vertex. Null when nothing could merge. */
export function mergeFishGeometry(g: THREE.Object3D): THREE.BufferGeometry | null {
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const geos: THREE.BufferGeometry[] = [];
  const meshes: THREE.Mesh[] = [];
  g.traverse((o) => void ((o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh)));
  // A real model is one mesh: it keeps its index, so its corners stay shared (a quarter of the memory, 30 Dec).
  const keep = meshes.length === 1;
  for (const m of meshes) {
    const src = m.geometry.index && !keep ? m.geometry.toNonIndexed() : m.geometry.clone();
    const geo = new THREE.BufferGeometry();
    if (src.index) geo.setIndex(src.index.clone());
    geo.setAttribute('position', src.getAttribute('position').clone());
    const nrm = src.getAttribute('normal');
    if (nrm) geo.setAttribute('normal', nrm.clone());
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial | undefined;
    if (mat?.map) geo.setAttribute('uv', src.getAttribute('uv').clone());
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    tmpColor.copy(mat?.color ?? new THREE.Color('#ffffff'));
    const n = geo.getAttribute('position').count;
    const col = new Float32Array(n * 3);
    const own = src.getAttribute('color'); // a fish body brings its own colours
    for (let i = 0; i < n; i++) col.set(own ? [own.getX(i) * tmpColor.r, own.getY(i) * tmpColor.g, own.getZ(i) * tmpColor.b] : [tmpColor.r, tmpColor.g, tmpColor.b], i * 3);
    src.dispose();
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geos.push(geo);
  }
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
