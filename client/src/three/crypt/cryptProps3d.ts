// THE CRYPT'S MADE PROPS (29 Dec, owner: "many crypt items are still old models"): sarcophagus, coffin, bone heap, urns, gravestone, headless knight, great mushroom, cage,
// pillars, fire basket, candles, basin, cask and crystals, all in ONE file with one pair of pictures (art-src/blender/pack_crypt.py), so every section of the map draws them in
// one go (cryptMap3d.ts merges them). Until the file is in, the shapes of cryptModels.ts stand there. Looks only: what blocks, burns or breaks is decided where it always was.
import * as THREE from 'three';
import { retryDownload } from '../models/retryDownload.ts';
import type { PropLook } from './cryptLayout.ts';

export const CRYPT_PIECES = [
  'sarcophagus', 'coffin', 'bones', 'urns', 'grave', 'knight', 'greatcap', 'cage', 'rosepillar', 'gembowl', 'pillar', 'drums', 'lowwall', 'skullrubble', 'brazier', 'candelabrum', 'candles', 'fountain', 'cask', 'crystal',
] as const;
export type CryptPiece = (typeof CRYPT_PIECES)[number];
export interface Piece { geo: THREE.BufferGeometry; wicks: THREE.Vector3[] }
interface Kit { pieces: ReadonlyMap<CryptPiece, Piece>; mat: THREE.MeshStandardMaterial; glow: THREE.MeshStandardMaterial }

/** What shines by itself in the dark: the great mushroom, the crystals and the bowl of stones. */
const GLOWS: ReadonlySet<CryptPiece> = new Set<CryptPiece>(['greatcap', 'gembowl', 'crystal']);
/** Which pieces stand for a look: one per spot, chosen by its seed, so a floor is no row of twins. Looks that are not here keep their own shape
 *  (the small glowcaps must glow as the item does; crates, web, timber and shelves read well as they are). */
export const MADE: Partial<Record<PropLook, readonly CryptPiece[]>> = {
  sarcophagus: ['sarcophagus', 'grave', 'sarcophagus', 'coffin'],
  statue: ['knight', 'cage', 'knight'],
  bones: ['bones'],
  barrel: ['cask', 'urns'],
  brazier: ['brazier'],
  candles: ['candelabrum', 'candles'],
  fountain: ['fountain'],
  pillar: ['pillar', 'rosepillar'],
  bigcap: ['greatcap'],
  cluster: ['crystal', 'gembowl', 'crystal'],
  heap: ['drums', 'lowwall'],
  rubble: ['skullrubble', 'skullrubble'],
  stone: ['grave'],
};

let kit: Kit | null = null;
let coming: Promise<void> | null = null;

/** Takes the named pieces, their flames' places and the one material out of a baked file's scene (cryptWalls3d.ts too). */
export function takePieces<T extends string>(scene: THREE.Object3D, ids: readonly T[], file: string): { pieces: Map<T, Piece>; mat: THREE.MeshStandardMaterial } {
  scene.updateMatrixWorld(true);
  const pieces = new Map<T, Piece>();
  let mat: THREE.MeshStandardMaterial | null = null;
  for (const id of ids) {
    const o = scene.getObjectByName(id) as THREE.Mesh | undefined;
    if (!o?.isMesh) throw new Error(`${id}: not in ${file}`);
    mat ??= o.material as THREE.MeshStandardMaterial;
    pieces.set(id, { geo: o.geometry.clone().applyMatrix4(o.matrixWorld), wicks: [] });
  }
  scene.traverse((o) => {
    const id = /^(?:wick|fire)_([a-z]+)/.exec(o.name)?.[1] as T | undefined;
    if (id) pieces.get(id)?.wicks.push(o.getWorldPosition(new THREE.Vector3()));
  });
  if (mat!.map) mat!.map.anisotropy = 4;
  return { pieces, mat: mat! };
}

export function takeKit(scene: THREE.Object3D): Kit {
  const { pieces, mat } = takePieces(scene, CRYPT_PIECES, 'crypt-props.glb');
  const glow = mat.clone();
  glow.emissive.set('#ffffff');
  glow.emissiveMap = glow.map;
  glow.emissiveIntensity = 0.28;
  return { pieces, mat, glow };
}

/** The file, once for the page. Never throws: without it the old shapes stay, and the next trip asks again. */
export function loadCryptProps(): Promise<void> {
  coming ??= retryDownload(async () => {
    const [{ GLTFLoader }, { default: url }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('../../assets/models/crypt-props.glb?url')]);
    kit = takeKit((await new GLTFLoader().loadAsync(url)).scene);
  }).catch((error: unknown) => {
    coming = null;
    console.warn('The crypt props are not here, the plain ones stand in', error);
  });
  return coming;
}
export const cryptPropsIn = (): boolean => kit !== null;

/** Puts the made piece for this look in `g`; the flames' places (local), or null when there is none (yet). */
export function madeProp(g: THREE.Object3D, look: PropLook, seed: number): { x: number; y: number; z: number; size: number }[] | null {
  const list = MADE[look];
  if (!kit || !list?.length) return null;
  const id = list[seed % list.length]!;
  const p = kit.pieces.get(id)!;
  g.add(new THREE.Mesh(p.geo, GLOWS.has(id) ? kit.glow : kit.mat));
  if (id === 'brazier') return [{ x: 0, y: 0.72, z: 0, size: 0.16 }];
  return p.wicks.map((w, i) => ({ x: w.x, y: w.y - 0.01, z: w.z, size: i ? 0.05 : 0.065 }));
}
