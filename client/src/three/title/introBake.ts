// Bakes many small coloured parts into ONE mesh (vertex colours), for the still backdrops of the start: the title's street
// (introStreet3d.ts) and the maker's room (charMaker/makerRoom3d.ts). One draw call each, whatever the number of parts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface Baker {
  /** Where the next parts stand (a house, a tree); starts at the origin. */
  readonly at: THREE.Matrix4;
  /** Takes the geometry over (it is freed here) and returns the baked part, for a colour touch-up. */
  put(geo: THREE.BufferGeometry, tone: string, x: number, y: number, z: number, rot?: THREE.Euler): THREE.BufferGeometry;
  /** Joins all parts; the caller frees the mesh's geometry and material. */
  mesh<M extends THREE.Material>(mat: M): THREE.Mesh<THREE.BufferGeometry, M>;
}

export function createBaker(at = new THREE.Matrix4()): Baker {
  const parts: THREE.BufferGeometry[] = [];
  const local = new THREE.Matrix4();
  const col = new THREE.Color();
  const none = new THREE.Euler();
  return {
    at,
    put(geo, tone, x, y, z, rot = none) {
      const part = geo.index ? geo.toNonIndexed() : geo;
      if (part !== geo) geo.dispose();
      part.deleteAttribute('uv');
      part.applyMatrix4(local.makeRotationFromEuler(rot).setPosition(x, y, z).premultiply(at));
      col.set(tone);
      const c = new Float32Array(part.attributes.position!.count * 3);
      for (let i = 0; i < c.length; i += 3) col.toArray(c, i);
      part.setAttribute('color', new THREE.BufferAttribute(c, 3));
      parts.push(part);
      return part;
    },
    mesh(mat) {
      const geo = mergeGeometries(parts);
      for (const p of parts) p.dispose();
      parts.length = 0;
      return new THREE.Mesh(geo, mat);
    },
  };
}
