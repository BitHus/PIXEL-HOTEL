// ONE DRAW CALL FOR A MODEL OF LOOSE PARTS (28 Dec): a small animal from a file is a body, a head and four legs, each its own mesh that the
// clips move. Here every part becomes a bone of the same name in ONE skinned mesh, so the clips still find them and the picture is the same.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Turns the direct child meshes of `root` into one skin (all of them wear the first one's material). A part that changes shape itself stays loose. */
export function oneSkin(root: THREE.Object3D): void {
  const parts = root.children.filter((o): o is THREE.Mesh<THREE.BufferGeometry, THREE.Material> => o instanceof THREE.Mesh && o.children.length === 0 && !o.geometry.morphAttributes.position);
  if (parts.length < 2) return;
  const geo = mergeGeometries(parts.map(({ geometry: g }, i) => {
    const n = g.getAttribute('position').count;
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(new Uint8Array(n * 4).map((_, k) => (k % 4 ? 0 : i)), 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, k) => (k % 4 ? 0 : 1)), 4));
    return g;
  }));
  const bones = parts.map((p) => {
    const b = new THREE.Bone();
    b.name = p.name;
    b.position.copy(p.position);
    b.quaternion.copy(p.quaternion);
    b.scale.copy(p.scale);
    return b;
  });
  const skin = new THREE.SkinnedMesh(geo, parts[0]!.material);
  skin.castShadow = parts[0]!.castShadow;
  skin.receiveShadow = parts[0]!.receiveShadow;
  skin.frustumCulled = false; // a few hundred triangles; its box would be that of the unposed parts
  for (const p of parts) p.geometry.dispose();
  root.remove(...parts);
  root.add(...bones, skin);
  // Every part keeps its own space: a bone moves it from there to its place.
  skin.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
}
