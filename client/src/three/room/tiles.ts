// ONE DRAW, ONLY WHAT IS IN VIEW (30 Dec). A phone sees a small part of a room, but a merged room is one mesh: all of it was drawn. These helpers cut a
// merged mesh into square tiles inside ONE THREE.BatchedMesh: the same triangles, the same picture, still one draw call, and the renderer
// leaves out every tile outside the view. Used by the yard, the room batch (roomBatch.ts) and the lean merge (mergeStatic.ts). No rules here.
import * as THREE from 'three';

/** First corner of every triangle, per tile of `size` units (a triangle belongs to the tile its middle lies in). Not indexed. */
export function tileLists(pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, size: number): number[][] {
  const byTile = new Map<string, number[]>();
  for (let i = 0; i + 2 < pos.count; i += 3) {
    const x = Math.floor((pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3 / size);
    const z = Math.floor((pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3 / size);
    const k = `${x},${z}`;
    const list = byTile.get(k);
    if (list) list.push(i);
    else byTile.set(k, [i]);
  }
  return [...byTile.values()];
}

/** The triangles that start at these corners, as their own geometry. */
export function cutOut(src: THREE.BufferGeometry, list: readonly number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(src.attributes) as [string, THREE.BufferAttribute][]) {
    const n = a.itemSize;
    const from = a.array as Float32Array;
    const arr = new (from.constructor as Float32ArrayConstructor)(list.length * 3 * n);
    list.forEach((v, i) => arr.set(from.subarray(v * n, (v + 3) * n), i * 3 * n));
    g.setAttribute(name, new THREE.BufferAttribute(arr, n, a.normalized));
  }
  return g;
}

/** These pieces (same attributes, not indexed) as one draw, each left out when the camera does not see it. Frees the pieces. */
export function oneDraw(pieces: readonly THREE.BufferGeometry[], material: THREE.Material): THREE.BatchedMesh {
  const b = new THREE.BatchedMesh(pieces.length, pieces.reduce((n, g) => n + g.getAttribute('position').count, 0), 0, material);
  b.sortObjects = false;
  for (const g of pieces) {
    b.setMatrixAt(b.addInstance(b.addGeometry(g)), new THREE.Matrix4());
    g.dispose();
  }
  // Whoever frees the merged geometry (as for a plain mesh) frees the batch's own small textures too.
  let gone = false;
  const free = (): void => {
    if (gone) return;
    gone = true;
    THREE.BatchedMesh.prototype.dispose.call(b); // frees the geometry as well
  };
  b.geometry.addEventListener('dispose', free);
  b.dispose = () => (free(), b);
  return b;
}

/** FOR THE BUDGET TESTS: the triangles a batch draws for a camera, as the renderer picks them (each shown piece by its bounding ball). */
export function trisInView(m: THREE.BatchedMesh, f: THREE.Frustum): number {
  let n = 0;
  const [ball, at] = [new THREE.Sphere(), new THREE.Matrix4()];
  for (let i = 0; i < m.instanceCount; i++) {
    if (!m.getVisibleAt(i)) continue;
    const geo = m.getGeometryIdAt(i);
    m.getMatrixAt(i, at);
    if (f.intersectsSphere(m.getBoundingSphereAt(geo, ball)!.applyMatrix4(at).applyMatrix4(m.matrixWorld))) n += m.getGeometryRangeAt(geo)!.count / 3;
  }
  return n;
}
