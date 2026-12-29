// THE CRYPT'S MADE WALL PIECES (29 Dec, owner: "many wall things still have old models or look weirdly generated"): what hangs on and sits in the walls, in ONE file with one pair of
// pictures (art-src/models/crypt-walls.json, baked by art-src/blender/pack_crypt.py): skull niche, wall grave, candle niche, barred window, bookcase, shield and swords, casks, gargoyle,
// overgrown arch, hanging, buttress, banners, candle sconce, torch holder and chain. cryptBays3d.ts, cryptDressing3d.ts and cryptMap3d.ts draw them (instanced, as before); until the file
// is in, their own plain shapes stand there. Local space: the wall's face is z 0, out of the wall is +z, the floor y 0; nothing comes further out than 0.24. No marks or signs on any of them.
import type * as THREE from 'three';
import { retryDownload } from '../models/retryDownload.ts';
import { fadeToFog, type FadeUniforms } from './cryptGround3d.ts';
import { takePieces, type Piece } from './cryptProps3d.ts';

export const WALL_PIECES = [
  'buttress', 'candles', 'skulls', 'lancet', 'burial', 'books', 'arms', 'casks', 'spout', 'roots', 'drape', 'bannerred', 'bannerblue', 'banner', 'sconce', 'torch', 'chain',
] as const;
export type WallPiece = (typeof WALL_PIECES)[number];

let kit: { pieces: ReadonlyMap<WallPiece, Piece>; mat: THREE.MeshStandardMaterial } | null = null;
let coming: Promise<void> | null = null;

/** The file, once for the page. Never throws: without it the plain shapes stay, and the next trip asks again. */
export function loadCryptWalls(): Promise<void> {
  coming ??= retryDownload(async () => {
    const [{ GLTFLoader }, { default: url }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('../../assets/models/crypt-walls.glb?url')]);
    kit = takePieces((await new GLTFLoader().loadAsync(url)).scene, WALL_PIECES, 'crypt-walls.glb');
  }).catch((error: unknown) => {
    coming = null;
    console.warn('The crypt wall pieces are not here, the plain ones stand in', error);
  });
  return coming;
}
export const cryptWallsIn = (): boolean => kit !== null;
/** A made piece, or null while the file is not in. */
export const wallPiece = (id: WallPiece): Piece | null => kit?.pieces.get(id) ?? null;
/** Their one material, fading into this map's dark (only when cryptWallsIn). */
export function wallMaterial(dim: FadeUniforms): THREE.MeshStandardMaterial {
  const m = kit!.mat.clone();
  fadeToFog(m, dim);
  return m;
}
/** The same material for a piece that stands in the room as a prop (the map merges and fades it itself). */
export const wallPropMaterial = (): THREE.MeshStandardMaterial => kit!.mat;
/** Which banner hangs there for a cloth colour: the red or the blue one, or the pale one dyed in that colour. */
export const bannerFor = (cloth: string): 'bannerred' | 'bannerblue' | 'banner' => (cloth === 'crimson' ? 'bannerred' : cloth === 'navy' ? 'bannerblue' : 'banner');
