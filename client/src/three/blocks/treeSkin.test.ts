import { expect, it } from 'vitest';
import { allSeedIds, getBlockType, isBlockId, seedProduct } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { treeSkin } from './treeSkin.ts';

const blocks = new Set(allSeedIds().map(seedProduct).filter(isBlockId));

it('every block seed has a cached, atlas-ready skin with a rank-dependent glow', () => {
  for (const id of blocks) {
    const { rank } = getBlockType(id);
    const m = treeSkin(id);
    expect(treeSkin(id)).toBe(m);
    const map = m.map as THREE.DataTexture;
    expect(map, id).toBeInstanceOf(THREE.DataTexture);
    expect(map.image.data?.length, id).toBe(16 * 16 * 4);
    expect(map.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(m.emissiveIntensity > 0).toBe(rank !== 'common');
    if (rank !== 'common') expect(m.emissiveMap).toBe(map);
  }
});

it('retains surface and shape differences in the baked pixels', () => {
  const pixels = (id: string) => (treeSkin(id).map as THREE.DataTexture).image.data?.join();
  expect(new Set([...blocks].map(pixels)).size).toBe(blocks.size);
});
