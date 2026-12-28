import { getBlockType, isBlockId } from '@pixel-hotel/shared';
import * as THREE from 'three';
import tiles from './treeSkins.json';

const cache = new Map<string, THREE.MeshStandardMaterial>();
const glow = { common: 0, rare: 0.05, ultra_rare: 0.1, legendary: 0.3 };

/** Unpack a tile from tools/bake-tree-skins.mjs once. PlantBatch copies these
 * pixels straight to its atlas, without drawing or reading a canvas on a phone. */
export function treeSkin(blockId: string): THREE.MeshStandardMaterial {
  const cached = cache.get(blockId);
  if (cached) return cached;
  // a new block that missed the bake (treeSkin.test.ts tells) draws as stone instead of breaking the land
  const tile = atob(tiles[blockId as keyof typeof tiles] ?? tiles.stone);
  const rgba = new Uint8Array(16 * 16 * 4);
  for (let i = 0; i < 256; i++) {
    const pair = tile.charCodeAt(48 + (i >> 1));
    const offset = (i % 2 ? pair >> 4 : pair & 15) * 3;
    for (let k = 0; k < 3; k++) rgba[i * 4 + k] = tile.charCodeAt(offset + k);
    rgba[i * 4 + 3] = 255;
  }
  const map = new THREE.DataTexture(rgba, 16, 16);
  map.colorSpace = THREE.SRGBColorSpace;
  map.flipY = true;
  map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({
    map, roughness: 0.55, emissive: 0xffffff, emissiveMap: map,
    emissiveIntensity: glow[isBlockId(blockId) ? getBlockType(blockId).rank : 'common'],
  });
  cache.set(blockId, material);
  return material;
}
