// THE FISH (30 Dec, owner chose these over the block shapes): one model per species, drawn first as a sheet, shaped by Meshy, the same picture
// on both flanks (assets/models/fish/<catch id>.glb: 1000 to 1650 triangles, 35 to 65 KB). A file is fetched only when its fish is needed: on the
// line, on the catch wall, in the tank. Everything that shows a fish asks game/catchShow3d.ts buildFish3d. Until its file is in (or when it
// cannot be fetched) the fish of fx/fishCharms3d.ts stands in, the one the dishes are made with.
import * as THREE from 'three';

const FILES = import.meta.glob<string>('../../assets/models/fish/*.glb', { query: '?url', import: 'default', eager: true }); // the addresses only
const fileOf = (id: string): string | undefined => FILES[`../../assets/models/fish/${id}.glb`];
export const FISH_MODEL_IDS: readonly string[] = Object.keys(FILES).map((f) => f.replace(/^.*\/|\.glb$/g, ''));

/** From nose to tail in the game (the files are 1 long). */
export const FISH_LONG = 1.44;

export interface FishModel {
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
}
const ready = new Map<string, FishModel>();
const coming = new Map<string, Promise<void>>();
/** The model of a fish whose file is in. Shared: never change its shape or material. */
export const fishModel = (id: string): FishModel | undefined => ready.get(id);
/** Its file is not in yet. */
export const fishLate = (id: string): boolean => fileOf(id) !== undefined && !ready.has(id);

/** 29 DEC (owner: another colour on each side). The paint is the same left and right, the light was not: a flank and its flat fins look straight
 *  at the sun or straight away from it. Every normal leans to the fish's own back (the plane between its sides), so the flanks get nearly the
 *  same light while back and belly keep their shape. */
export const SIDE_K = 0.26;
export function evenSides(geo: THREE.BufferGeometry): void {
  const n = geo.getAttribute('normal');
  if (!n) return;
  const v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) {
    v.fromBufferAttribute(n, i);
    v.set(v.x * 0.7, v.y * 0.6 + 0.7, v.z * SIDE_K).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
}

/** Takes the shape and picture of a species in: head to -x, back up, FISH_LONG long, even light on both flanks. */
export function putFish(id: string, file: THREE.BufferGeometry, map: THREE.Texture | null): void {
  const geo = file.clone().rotateY(Math.PI).scale(FISH_LONG, FISH_LONG, FISH_LONG);
  evenSides(geo);
  ready.set(id, { geo, mat: new THREE.MeshStandardMaterial({ map, roughness: 0.62, metalness: 0 }) });
}

/** Fetches the model of a fish, once; nothing for any other id. A load that failed may be tried again. */
export function loadFish(id: string): Promise<void> {
  const url = fileOf(id);
  if (!url || ready.has(id)) return Promise.resolve();
  let p = coming.get(id);
  if (!p) {
    p = import('three/addons/loaders/GLTFLoader.js')
      .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url))
      .then(({ scene }) => {
        scene.updateMatrixWorld(true);
        const m = scene.getObjectByProperty('isMesh', true) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
        putFish(id, m.geometry.applyMatrix4(m.matrixWorld), m.material.map);
      })
      .finally(() => coming.delete(id));
    coming.set(id, p);
  }
  return p;
}
