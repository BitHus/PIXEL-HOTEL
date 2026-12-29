// THE FISHMONGER'S STALL (owner 29 Dec: "the fish stall is not nice", "the fish do not look like our fish"): chunky oak, a striped cloth, a net,
// a lantern, a weighing stand, a sleeping gull, and on the ice, the hooks and the scale the fish of the fish book themselves. One file
// (art-src/blender/build_fish_stall.py), one picture, one draw call; its snow is a second mesh, drawn only in the town's snow.
// South Beach has the same stall (nobody behind it), and its smoke hut hangs the file's third mesh, 'smoked'.
// The roof covers the back half only, so the seller behind the counter is in view from above. Local: x along the counter, +z the customer.
import * as THREE from 'three';
import { retryDownload } from '../models/retryDownload.ts';

/** Where the seller stands (on the step), and the reach of the stall and its goods. Local, in cells. */
export const STALL_SELLER = { x: 0, z: 0.02, step: 0.15 } as const;
export const STALL_BODY = { x: 0.5, z: 0, hw: 2.05, hd: 1.15, h: 2.5 } as const;
/** What the file must stay within (fishStall3d.test.ts). */
export const STALL_TRIS = 11_500;

/** The stall out of its file, with or without its snow. Geometry and pictures are shared: never dispose them. */
export function stallOf(scene: THREE.Object3D, snow: boolean): THREE.Group {
  const out = new THREE.Group();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.name === 'smoked' || (o.name === 'snow' && !snow)) return;
    const map = (o.material as THREE.MeshStandardMaterial).map;
    if (map) map.anisotropy = 4;
    const m = new THREE.Mesh(o.geometry, o.material);
    m.name = o.name;
    m.applyMatrix4(o.matrixWorld);
    m.receiveShadow = true;
    m.castShadow = o.name !== 'snow';
    out.add(m);
  });
  return out;
}

/** The smoked fish at these places (hanging from the point given), brown from the smoke: one draw call. */
export function smokedOf(scene: THREE.Object3D, places: readonly THREE.Matrix4[]): THREE.InstancedMesh {
  scene.updateMatrixWorld(true);
  const one = scene.getObjectByName('smoked') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  const mat = one.material.clone();
  mat.color.set('#dc9a5c');
  const out = new THREE.InstancedMesh(one.geometry, mat, places.length);
  places.forEach((p, i) => out.setMatrixAt(i, p.clone().multiply(one.matrixWorld)));
  out.name = 'smoked';
  out.castShadow = true;
  return out;
}

let coming: Promise<THREE.Object3D> | null = null;
/** The file, fetched once for the page. A load that failed may be tried again. */
async function file(): Promise<THREE.Object3D> {
  coming ??= retryDownload(async () => {
    const [{ GLTFLoader }, { default: url }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('../../assets/models/fish-stall.glb?url')]);
    return (await new GLTFLoader().loadAsync(url)).scene;
  });
  coming.catch(() => { coming = null; });
  return coming;
}
export const loadFishStall = async (snow: boolean): Promise<THREE.Group> => stallOf(await file(), snow);
export const loadSmoked = async (places: readonly THREE.Matrix4[]): Promise<THREE.InstancedMesh> => smokedOf(await file(), places);
