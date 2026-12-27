import * as THREE from 'three';

/** FOR THE BUDGET TESTS (tavern, hotel lobby). The land outside is one batch of tiles and the renderer leaves out the tiles outside the view (yard/yard3d.ts tiled): only those in `f`, by the same bounding balls. */
export function landTris(m: THREE.BatchedMesh, f: THREE.Frustum): number {
  let n = 0;
  const [ball, at] = [new THREE.Sphere(), new THREE.Matrix4()];
  for (let i = 0; i < m.instanceCount; i++) {
    const geo = m.getGeometryIdAt(i);
    m.getMatrixAt(i, at);
    if (f.intersectsSphere(m.getBoundingSphereAt(geo, ball)!.applyMatrix4(at).applyMatrix4(m.matrixWorld))) n += m.getGeometryRangeAt(geo)!.count / 3;
  }
  return n;
}
