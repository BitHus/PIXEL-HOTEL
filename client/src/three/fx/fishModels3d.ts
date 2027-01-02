// THE FISH: one model per species, drawn first as a sheet, shaped by Meshy and refined in art-src/fish-30dec/round.mjs, the same markings
// on both flanks (assets/models/fish/<catch id>.glb: 1000 to 1650 triangles, 35 to 65 KB). A file is fetched only when its fish is needed: on the
// line, on the catch wall, in the tank. Everything that shows a fish asks game/catchShow3d.ts buildFish3d. Until its file is in (or when it
// cannot be fetched) the fish of fx/fishCharms3d.ts stands in, the one the dishes are made with.
import * as THREE from 'three';
import { fishShine, shineRank } from './fishShine.ts';

const FILES = import.meta.glob<string>('../../assets/models/fish/**/*.glb', { query: '?url', import: 'default', eager: true }); // the addresses only
const fileOf = (id: string): string | undefined => FILES[`../../assets/models/fish/${id}.glb`];
/** 'small/<id>' = the same fish with few triangles, for a piece that holds many (art-src/fish-30dec/small.py). */
export const FISH_MODEL_IDS: readonly string[] = Object.keys(FILES).filter((f) => !f.includes('/small/')).map((f) => f.replace(/^.*\/|\.glb$/g, ''));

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
export const SIDE_K = 0.32;
export function evenSides(geo: THREE.BufferGeometry, id: string): void {
  const [x, y, z] = id === 'big_tipper' ? [0.7, 0.6, 0.26] as const : [0.85, 0.84, SIDE_K] as const;
  const n = geo.getAttribute('normal');
  if (!n) return;
  const v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) {
    v.fromBufferAttribute(n, i);
    v.set(v.x * x, v.y * y + 0.7, v.z * z).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
}

const watchers = new Set<(id: string) => void>();
/** Runs `f` each time a model comes in, however late (a stand-in on show makes way for it). Returns the way to stop. */
export function onFishIn(f: (id: string) => void): () => void {
  watchers.add(f);
  return () => void watchers.delete(f);
}

/** Takes the shape and picture of a species in: head to -x, back up, FISH_LONG long, even light on both flanks. */
export function putFish(id: string, file: THREE.BufferGeometry, map: THREE.Texture | null): void {
  const geo = file.clone().rotateY(Math.PI).scale(FISH_LONG, FISH_LONG, FISH_LONG);
  evenSides(geo, id);
  ready.set(id, { geo, mat: fishShine(new THREE.MeshStandardMaterial({ map, roughness: 0.62, metalness: 0 }), shineRank(id)) });
  for (const f of [...watchers]) f(id);
}

/** A file that is not in after this long counts as failed, so it may be asked for again (it is still welcome when it does come). */
export const FISH_GIVE_UP_MS = 20_000;
/** Fetches the model of a fish, once; nothing for any other id. A load that failed may be tried again. */
export function loadFish(id: string): Promise<void> {
  const url = fileOf(id);
  if (!url || ready.has(id)) return Promise.resolve();
  let p = coming.get(id);
  if (!p) {
    const load = import('three/addons/loaders/GLTFLoader.js')
      .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url))
      .then(({ scene }) => {
        if (ready.has(id)) return; // a second try was faster
        scene.updateMatrixWorld(true);
        const m = scene.getObjectByProperty('isMesh', true) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
        // The loader only warns about a picture it cannot read: that would be a white fish for the whole visit.
        if (!m.material.map) throw new Error(`fish ${id}: no picture`);
        putFish(id, m.geometry.applyMatrix4(m.matrixWorld), m.material.map);
      });
    p = new Promise<void>((yes, no) => {
      const t = setTimeout(() => no(new Error(`fish ${id}: too slow`)), FISH_GIVE_UP_MS);
      load.then(yes, no).finally(() => clearTimeout(t));
    }).finally(() => coming.delete(id));
    coming.set(id, p);
  }
  return p;
}

/** How long a place waits for a fish to come in as itself before the stand-in is shown. */
export const FISH_PATIENCE_MS = 2500;
/** Settles when the model is in, when it failed, or when patience runs out; never rejects. */
export const fishSoon = (id: string): Promise<void> => {
  if (!fishLate(id)) return Promise.resolve();
  return new Promise((done) => {
    const t = setTimeout(done, FISH_PATIENCE_MS);
    loadFish(id).catch(() => undefined).finally(() => {
      clearTimeout(t);
      done();
    });
  });
};
